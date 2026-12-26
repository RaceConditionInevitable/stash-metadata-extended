import type {Metadata} from './sceneEdit.ts'
import { z } from 'zod'
import { contextSchema, sceneSchema, type Scene } from './model.ts'
import { validateDomain } from './validate.ts'

const id = z.string().regex(/\S/)
export const catalogSchema = z.strictObject({
  context: contextSchema,
  mappings: z.array(z.strictObject({instanceId:id, key:id, tagId:id}))
})
export type Catalog = z.infer<typeof catalogSchema>
export type Snapshot = Catalog & {
  native?:Metadata, tags:string[], performers:string[], field:unknown, stamp:string, unrelated:string
}
type Owner = NonNullable<NonNullable<Scene['lastProjection']>['owners']>[number]
type Link = Pick<Owner,'kind'|'nativeId'>
export type Decision = Link & {action:'add-direct'|'release-external'|'keep'|'remove'|'restore'|'accept-removal'}
export type LinkResolution = Link & {action:'restore'|'accept-removal'}
export const sorted = (ids:string[]) => [...new Set(ids)].sort()
export const same = (a:unknown,b:unknown) => JSON.stringify(a) === JSON.stringify(b)
const matches = (a:Link,b:Link) => a.kind === b.kind && a.nativeId === b.nativeId

export function openScene(state:Snapshot,historicalPerformers:string[]=[],repair=false):Scene {
  const {sceneId,fileId,instanceId} = state.context
  if (state.field !== undefined && typeof state.field !== 'string') throw Error('Invalid scene field')
  const raw = state.field === undefined ? {
    schema_version:1, revision:0, instanceId, sceneId, fileId, characters:[], appearances:[],
    assignments:[], songUsages:[], externalNativeTagKeys:[], reviewStates:[]
  } : JSON.parse(state.field)
  // A removed performer can occur in the before-image only. Drafts must pass the live context.
  const result = validateDomain(raw,{...state.context,
    performerIds:sorted([...state.context.performerIds,...historicalPerformers])})
  if(result.ok) return result.scene
  if(repair && !result.issues.some(i=>i.code==='scope-mismatch'||i.code==='invalid-shape'))
    return {...sceneSchema.parse(raw),instanceId}
  throw Error(JSON.stringify(result.issues))
}

function project(scene:Scene, catalog:Catalog):Owner[] {
  const map = new Map<string,string>()
  const used = new Set<string>()
  for (const {instanceId,key,tagId} of catalog.mappings) {
    if (instanceId !== catalog.context.instanceId || map.has(key) || used.has(tagId))
      throw Error('Ambiguous or foreign mapping')
    map.set(key,tagId)
    used.add(tagId)
  }
  function lookup(key:string) {
    const value = map.get(key)
    if (!value) throw Error('Missing mapping for '+key)
    return value
  }
  const owners:Owner[] = scene.externalNativeTagKeys.map(key =>
    ({kind:'tag',nativeId:lookup(key),source:'external',localId:key}))
  for (const fact of scene.assignments) {
    const nativeId = lookup(fact.tagKey)
    if (fact.status !== 'confirmed') continue
    const refs = Object.values(fact.slots).flat()
    if(refs.length && refs.every(ref=>ref.type==='song'||ref.type==='recording')) continue
    const source = fact.origin === 'derived' ? 'rule' : fact.origin === 'external' ? 'external'
      : refs.length && refs.every(ref => ref.type === 'scene') ? 'direct' : 'context'
    owners.push({kind:'tag',nativeId,source,localId:fact.id})
  }
  for (const person of scene.characters) {
    if (person.performerId !== null) owners.push({
      kind:'performer',nativeId:person.performerId,source:'character',localId:person.id
    })
  }
  return owners
}

export function delta(before:string[],after:string[]) {
  return {
    add:after.filter(id => !before.includes(id)),
    remove:before.filter(id => !after.includes(id)),
    retain:before.filter(id => after.includes(id))
  }
}

function reconcile(current:Snapshot, previous:Scene, draft:Scene, decisions:Decision[]) {
  const prior = previous.lastProjection
  const old = project(previous,current)
  const owners = project(draft,current)
  const conflicts:string[] = []
  const ambiguous:Link[] = []
  const unresolved:Link[] = []
  const resolutions:LinkResolution[] = []
  const applied = new Set<Decision>()
  function choose(link:Link, action:Decision['action']) {
    const decision = decisions.find(d => matches(d,link) && d.action === action)
    if (decision) applied.add(decision)
    return !!decision
  }
  // An ID remap must never turn a previously verified fact into a silent move.
  if (prior?.owners && !same(prior.owners.filter(o => o.localId !== undefined),old))
    conflicts.push('Stored owners disagree with current mappings or assignments')
  // Native-only direct links have no assignment ID. Carry them through later
  // character edits without inferring any facts from legacy flat tags.
  const direct=prior?.owners?.filter(o=>o.kind==='tag' && o.source==='direct' && o.localId===undefined)??[]
  for(const owner of direct) {
    old.push(owner)
    if(!decisions.some(d=>matches(d,owner) && (d.action==='remove' || d.action==='accept-removal'))) owners.push(owner)
  }
  for(const decision of decisions) {
    if(decision.kind!=='tag' || decision.action!=='add-direct') continue
    const {nativeId}=decision
    // A direct link and contextual facts may be staged in the same review.
    if(current.tags.includes(nativeId) || owners.some(o=>matches(o,decision) &&
      (o.source==='external' || o.localId===undefined))) continue
    owners.push({kind:'tag',nativeId,source:'direct'})
    applied.add(decision)
  }
  for (const kind of ['tag','performer'] as const) {
    const native = kind === 'tag' ? current.tags : current.performers
    const last = (kind === 'tag' ? prior?.tagIds : prior?.performerIds) ?? []
    for (const nativeId of sorted([...native,...last,...old.filter(o => o.kind === kind).map(o => o.nativeId)])) {
      const link = {kind,nativeId}
      const wasOwned = old.some(o => matches(o,link))
      const wanted = owners.some(o => matches(o,link))
      if (!native.includes(nativeId)) {
        if(wasOwned) {
          const action=wanted?'restore':'accept-removal'
          resolutions.push({...link,action})
          if(!choose(link,action)) unresolved.push(link)
        }
        continue
      }
      const localBefore = old.some(o => matches(o,link) && o.source !== 'external')
      const external = !prior?.owners || !last.includes(nativeId) || !wasOwned ||
        prior.owners.some(o => matches(o,link) && o.source === 'external')
      if (wanted) {
        if (external && !choose(link,'release-external'))
          owners.push({...link,source:'external'})
        continue
      }
      if (external) {
        owners.push({...link,source:'external'})
        continue
      }
      if(localBefore) {
        ambiguous.push(link)
        if(choose(link,'remove')) continue
        if(!choose(link,'keep')) unresolved.push(link)
        owners.push({...link,source:'external'})
      }
    }
  }
  if (applied.size !== decisions.length) conflicts.push('Invalid or obsolete ownership decision')
  const ids = (kind:Link['kind']) => sorted(owners.filter(o => o.kind === kind).map(o => o.nativeId))
  return {conflicts,ambiguous,unresolved,resolutions,projection:{tagIds:ids('tag'),performerIds:ids('performer'),owners}}
}

function compareEdits(original:Scene, current:Scene, draft:Scene) {
  const keys = new Set([...Object.keys(original),...Object.keys(current),...Object.keys(draft)] as (keyof Scene)[])
  return [...keys].flatMap(key => {
    const local = !same(original[key],draft[key])
    const remote = !same(original[key],current[key])
    return local || remote ? [{
      key, original:original[key], current:current[key], proposed:draft[key],
      overlap:local && remote && !same(current[key],draft[key])
    }] : []
  })
}

export function planSave(base:Snapshot, current:Snapshot, draft:Scene, decisions:Decision[] = []) {
  const review = {base,current,draft,decisions,
    drift:{tags:delta(base.tags,current.tags),performers:delta(base.performers,current.performers)}}
  const blocked = (conflicts:string[]) => ({
    ...review,status:'blocked' as const,conflicts,next:undefined,tags:undefined,performers:undefined,
    ambiguous:undefined,unresolved:undefined,resolutions:undefined,edits:undefined
  })
  try {
    const historical=decisions.filter(d=>d.kind==='performer' && d.action==='accept-removal').map(d=>d.nativeId)
    const previous = openScene(current,historical,true)
    const result = validateDomain(draft,current.context)
    if (!result.ok) return blocked(result.issues.map(i => JSON.stringify(i)))
    const edits = compareEdits(openScene(base,historical,true),previous,result.scene)
    const {projection,ambiguous,unresolved,resolutions,conflicts} = reconcile(current,previous,result.scene,decisions)
    if (!same(base,current)) conflicts.push('Stale snapshot')
    if (draft.revision !== previous.revision || !same(draft.lastProjection,previous.lastProjection))
      conflicts.push('Stale revision or modified provenance')
    const tags = delta(current.tags,projection.tagIds)
    const performers = delta(current.performers,projection.performerIds)
    const next = {...result.scene,lastProjection:projection}
    const unchanged = same(previous,next) || (current.field === undefined && same(previous,result.scene))
    const changed = !unchanged || !!(tags.add.length || tags.remove.length || performers.add.length || performers.remove.length)
    if (changed) next.revision++
    if (!Number.isSafeInteger(next.revision)) conflicts.push('Revision overflow')
    return {...review,previous,next,tags,performers,ambiguous,unresolved,resolutions,conflicts,edits,
      status:conflicts.length ? 'blocked' as const : unresolved.length ? 'decision' as const : changed ? 'ready' as const : 'noop' as const}
  } catch (error) {
    return blocked([String(error)])
  }
}
