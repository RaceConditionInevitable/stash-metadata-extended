import {songs} from './songs'
import {factView,participants,relationshipKeys} from '../../core/facts'
import {sceneSchema,type Scene,type Definition} from '../../core/model'
import {validateDomain} from '../../core/validate'
import {allowsScene,changes,removableTag,type Metadata} from '../../core/sceneEdit'
import {openScene,sorted,same,type Catalog,type Decision} from '../../core/sync'
import {registrySchema,type Tag,type Snapshot} from '../../core/taxonomy'
import {assets,nativeImage,type Upload} from './artwork'
import {adapter,type SceneDetail,type Named} from './probe'
import {stashTransport,taxonomyRepository} from './taxonomy'
import {synchronizer} from './sync'
import {readRules,rulesForScene} from './rules'
import {evaluateRules} from '../../core/rules/evaluate'
import type {Category} from '../../core/taxonomy'
import {performerRepository} from './performers'
import {performerGenders,referencedPerformers} from '../../core/identity'

const key='smx.scene.v1'

export function sceneDocument(row:Pick<SceneDetail,'id'|'custom_fields'> & {files:{id:string}[]}) {
  const raw=row.custom_fields[key]
  if(raw===undefined) return null
  if(typeof raw==='string') {
    try {
      const doc=sceneSchema.parse(JSON.parse(raw))
      if(doc.sceneId===row.id && doc.fileId===row.files[0]?.id) return doc
    } catch { /* No fallback document for unknown formats. */ }
  }
  throw Error('Unsupported or mismatched scene data. Editing is disabled.')
}

// A direct performer reference may exist without a roster occurrence. Resolve
// those global IDs once per scene page, without treating them as native links.
export async function scenePageIdentity<T extends Pick<SceneDetail,'id'|'files'|'custom_fields'|'performers'>>(
  rows:T[],instanceId:string|null,signal:AbortSignal
) {
  const parsed=rows.map(row=>{
    try {
      const doc=sceneDocument(row)
      return doc&&doc.instanceId!==instanceId?undefined:doc
    } catch {return undefined}
  })
  const extras=parsed.flatMap((doc,index)=>{
    if(!doc)return []
    const native=new Set(rows[index].performers.map(person=>person.id))
    return referencedPerformers(doc).filter(id=>/^[1-9]\d*$/.test(id)&&!native.has(id))
  })
  const profiles=new Map((await performerRepository(signal).profiles(extras)).map(person=>[person.id,person]))
  return rows.map((row,index)=>{
    const doc=parsed[index]
    const native=row.performers.map(person=>person.id)
    const extra=doc?referencedPerformers(doc).flatMap(id=>{
      const person=profiles.get(id)
      return person&&!native.includes(id)?[person]:[]
    }):[]
    return {row,doc,people:[...row.performers,...extra],native,
      detached:doc?.characters.some(c=>c.performerId&&!native.includes(c.performerId))??false}
  })
}

export function portrait(person:Named) {
  if(!person.image_path || !/^\d+$/.test(person.id)) return
  const root=new URL('../../../',location.href)
  try {
    const raw=new URL(person.image_path,root)
    const path='performer/'+person.id+'/image'
    const local=new URL(path,root)
    if(raw.origin!==root.origin || raw.searchParams.has('default') ||
      ![local.pathname,'/'+path].includes(raw.pathname)) return
    const t=raw.searchParams.get('t')
    if(t && /^\d+$/.test(t)) local.searchParams.set('t',t)
    return local.href
  } catch {return}
}

export function safeSceneUrl(value:string) {
  if(!/^https?:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value)) return false
  try {
    const url=new URL(value)
    return !!url.hostname && !url.username && !url.password
  } catch {return false}
}

export type SceneTag=Pick<Tag,'id'|'name'|'stamp'> & {revision:number}
export type TagEdits={add:SceneTag[],remove:string[]}
export type NativeChoice='remove'|'external'|'restore'|'accept-removal'
export type NativeChoices={tags?:Record<string,NativeChoice>,performers?:Record<string,NativeChoice>}

function sceneOptions(entries:Snapshot) {
  if(entries.registry.pending) throw Error('Finish the pending taxonomy operation first.')
  return entries.tags.flatMap(({extension,id,name,stamp})=>
    extension && allowsScene(extension.signatures)
      ?[{id,name,stamp,revision:extension.definitionRevision}]:[])
    .sort((a,b)=>a.name.localeCompare(b.name,'en') || a.id.localeCompare(b.id))
}

export async function beginEdit(row:SceneDetail,paths:ReadonlySet<string>,signal:AbortSignal) {
  const send=stashTransport(signal)
  const api=adapter(send)
  const existing=sceneDocument(row)
  const file=row.files[0]
  if(!file) throw Error('A primary file is required for editing.')
  const relationshipKey=relationshipKeys(existing)
  const proposed=crypto.randomUUID()
  let initialId:string|undefined
  const nativeIds=new Set(row.performers.map(p=>p.id))
  const detached=sorted(existing?.characters.flatMap(c=>c.performerId&&!nativeIds.has(c.performerId)?[c.performerId]:[])??[])
  const performerRepo=performerRepository(signal)
  const extra=await performerRepo.profiles(referencedPerformers(existing).filter(id=>!nativeIds.has(id)))
  const knownPeople:Named[]=[...row.performers,...extra]
  const retained=knownPeople.map(p=>p.id)
  const taxonomy=taxonomyRepository(send,paths)
  let selected:SceneTag[]=[]
  let people=sorted([...retained,...row.performers.map(p=>p.id)])
  async function registry() {
    const response=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
    const state=registrySchema.parse(response.runPluginOperation)
    if(state.pending) throw Error('Finish the pending taxonomy operation first.')
    if(existing && !state.instanceId) throw Error('Scene registry missing. Restore the matching registry before editing.')
    return state
  }
  let categories:Category[]=[]
  const artwork=new Map<string,{id:string,native?:string,key:string|null}>()
  let reviewTags=new Map<string,{name:string,native?:string,key:string|null}>()
  async function catalog():Promise<Catalog> {
    const entries=await taxonomy.read()
    categories=entries.categories
    if(selected.length) {
      const current=sceneOptions(entries)
      for(const tag of selected) {
        if(!same(current.find(t=>t.id===tag.id),tag))
          throw Error('Scene tag changed or no longer allowed: '+tag.name+'. Reload before saving.')
      }
    }
    const state=entries.registry
    if(state.pending || (existing && !state.instanceId)) throw Error('Registry unavailable or pending.')
    const instanceId=state.instanceId??proposed
    initialId??=instanceId
    if(initialId!==instanceId) throw Error('Registry changed. Reload this scene.')
    const definitions:Definition[]=[]
    const mappings:Catalog['mappings']=[]
    reviewTags=new Map(entries.tags.map(tag=>[tag.id,{name:tag.name,native:nativeImage(tag),key:tag.extension?.artwork??null}]))
    for(const tag of entries.tags) {
      const ext=tag.extension
      if(!ext) continue
      const key=relationshipKey(tag.id,ext.catalogKey)
      if(!artwork.has(key)) artwork.set(key,{id:tag.id,native:nativeImage(tag),key:ext.artwork})
      mappings.push({key,instanceId,tagId:tag.id})
      definitions.push({key,displayName:tag.name,revision:ext.definitionRevision,
        primaryCategoryId:ext.primary??'uncategorized',secondaryCategoryIds:ext.secondary,
        nativeParentKey:null,signatures:ext.signatures})
    }
    return {mappings,context:{instanceId,sceneId:row.id,fileId:file.id,
      durationSeconds:file.duration||undefined,performerIds:people,
      registry:await songs(signal),definitions:{schema_version:1,definitions}}}
  }
  const sync=synchronizer(api,catalog)
  const base=await sync.read()
  if(!same(base.native,{title:row.title,date:row.date,director:row.director,code:row.code,
    rating100:row.rating100,organized:row.organized,details:row.details,urls:row.urls}) ||
    base.stamp!==row.updated_at || base.field!==row.custom_fields[key] ||
    !same(base.performers,sorted(row.performers.map(p=>p.id))) || !same(base.tags,sorted(row.tags.map(t=>t.id))))
    throw Error('Scene changed. Reload before editing.')
  const original=openScene(base,detached,true)
  const native=base.native!
  async function tagOptions() {
    const entries=await taxonomy.read()
    if(entries.registry.instanceId && entries.registry.instanceId!==initialId)
      throw Error('Registry changed. Reload this scene.')
    return sceneOptions(entries)
  }
  async function review(draft:Scene,metadata:Metadata,uploads:Upload[],restore:string[]=[],
    tags:TagEdits={add:[],remove:[]},choices:NativeChoices={}) {
    if(!same(native.urls,metadata.urls)) {
      if(metadata.urls.some(value=>!native.urls.includes(value) && !safeSceneUrl(value)))
        throw Error('Enter complete HTTP or HTTPS URLs without credentials, or remove empty rows.')
      if(new Set(metadata.urls).size!==metadata.urls.length) throw Error('Remove duplicate URLs.')
    }
    // Newly selected IDs are additional lookup requirements, never a rebase of scene state.
    const decisions:Decision[]=detached.flatMap(nativeId=>{
      const wanted=draft.characters.some(c=>c.performerId===nativeId)
      if(wanted && !restore.includes(nativeId)) return []
      return [{kind:'performer',nativeId,action:wanted?'restore':'accept-removal'}]
    })
    selected=tags.add
    for(const tag of selected) decisions.push({kind:'tag',nativeId:tag.id,action:removableTag(original,tag.id)?'restore':'add-direct'})
    for(const nativeId of tags.remove) {
      if(!removableTag(original,nativeId)) throw Error('Cannot remove a protected scene tag.')
      decisions.push({kind:'tag',nativeId,action:base.tags.includes(nativeId)?'remove':'accept-removal'})
    }
    for(const kind of ['tag','performer'] as const) {
      for(const [nativeId,choice] of Object.entries((kind==='tag'?choices.tags:choices.performers)??{})) {
        if(decisions.some(d=>d.kind===kind&&d.nativeId===nativeId)) continue
        decisions.push({kind,nativeId,action:choice==='external'?'keep':choice})
      }
    }
    people=sorted([...retained,...referencedPerformers(draft)])
    const newPeople=await performerRepo.profiles(people.filter(id=>!base.context.performerIds.includes(id)))
    if(newPeople.length!==people.length-base.context.performerIds.length)
      throw Error('A selected global character no longer exists. Resolve its references.')
    const snapshot={...base,context:{...base.context,performerIds:people,
      performerGenders:{...base.context.performerGenders,...performerGenders(newPeople)}}}
    const check=validateDomain(draft,snapshot.context)
    if(!check.ok) {
      const problem=check.issues[0]
      if(problem.path.includes('intervals') || problem.code==='timing-mismatch')
        throw Error('Use non-overlapping intervals within the file. End must be after start.')
      if(problem.path.includes('references'))
        throw Error('Reference timestamps must be within the file and before its end.')
      if(problem.path.includes('label')) throw Error('Enter a label for each character and appearance.')
      throw Error('Cannot save '+problem.path.join(' · ')+' ('+problem.code+'). Check the references.')
    }
    const proposal=await sync.preview(snapshot,draft,decisions,metadata)
    const plan=proposal.plan
    if(plan.status==='blocked') {
      const drift=plan.current
      const fields=drift.native?changes(original,original,native,drift.native)
        .map(c=>c.label+' changed from '+c.before+' to '+c.after):[]
      throw Error([...plan.conflicts,...fields,'Resolve conflicts or reload before saving.'].join(' '))
    }
    if(plan.status==='noop') throw Error('No changes to save.')
    const ruleConfig=await readRules(signal)
    const ground=evaluateRules(rulesForScene(ruleConfig,base.mappings),plan.next,
      {...snapshot.context,nativePerformerIds:plan.next.lastProjection.performerIds},categories)
    if(ground.blocked) throw Error('Ground rule validation blocks saving. Review the scene or run a ground-rule preview in Rules & Profiles.')
    const ids=new Set([...draft.characters,...draft.appearances].flatMap(c=>c.references?.map(r=>r.assetId)??[]))
    const pending=uploads.filter(u=>ids.has(u.key))
    const initialize=initialId===proposed && plan.writeDocument
    const optional=plan.ambiguous.filter(l=>l.kind==='tag' && !tags.remove.includes(l.nativeId)).map(l=>l.nativeId)
    const optionalPerformers=plan.ambiguous.filter(l=>l.kind==='performer').map(l=>l.nativeId)
    const resolutions=plan.resolutions.filter(link=>link.kind==='tag'
      ? !tags.remove.includes(link.nativeId)&&!tags.add.some(t=>t.id===link.nativeId)
      : !detached.includes(link.nativeId)||(!restore.includes(link.nativeId)&&link.action==='restore'))
    const unresolved=plan.unresolved
    async function save(){
      if(unresolved.length) throw Error('Resolve every affected native link before saving.')
      if((await readRules(signal)).revision!==ruleConfig.revision) throw Error('Rules or profiles changed. Review the scene again.')
      if(initialize) {
        const state=await registry()
        if(!state.instanceId) {
          const document={...state,instanceId:proposed,revision:state.revision+1}
          const result=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.commit',document:JSON.stringify(document)}})
          if(registrySchema.safeParse(result.runPluginOperation).data?.instanceId!==proposed)
            throw Error('Registry changed. Reload before saving.')
        } else if(state.instanceId!==proposed) throw Error('Instance changed. Reload before saving.')
      }
      for(const upload of pending) {
        try {await assets(send).put(upload)}
        catch {throw Error('Frame storage failed. Your draft is intact. Keep the timestamp or review again.')}
      }
      const result=await proposal.save()
      if(result.status==='review') throw Error('Scene changed since review. No scene write made. Reload to reconcile.')
      if(result.status!=='verified') throw Error('Save could not be verified. Reload and compare before retrying.')
    }
    const edits=changes(original,plan.next,native,metadata)
    for(const tag of selected) edits.push({label:'Scene tag',before:'Absent',after:tag.name+' (#'+tag.id+')'})
    for(const id of tags.remove) {
      const tag=row.tags.find(t=>t.id===id)
      const choice=choices.tags?.[id]??(tags.remove.includes(id)?'remove':undefined)
      edits.push({label:'Scene tag',before:tag?tag.name+' (#'+id+')':'Missing #'+id,
        after:choice==='remove'?(tag?'Remove native link':'Accept external removal'):
          choice==='external'?'Keep native link as external':'Choose remove or keep external'})
    }
    const describe=(doc:Scene,f:Scene['assignments'][number])=>
      factView(f,base.context.definitions.definitions,participants(doc,[...knownPeople,...newPeople]).label).summary
    for(const id of new Set([...original.assignments,...plan.next.assignments].map(f=>f.id))) {
      const a=original.assignments.find(f=>f.id===id)
      const b=plan.next.assignments.find(f=>f.id===id)
      if(!same(a,b)) edits.push({label:'Assignment · '+id.slice(0,8),
        before:a?describe(original,a):'New',after:b?describe(plan.next,b):'Removed'})
    }
    const ownership=plan.next.lastProjection.owners??[]
    return {ownership,optional,optionalPerformers,resolutions,unresolved:plan.unresolved,
      tagDetails:Object.fromEntries(reviewTags),save,initialize,changes:edits,
      tags:plan.tags,performers:plan.performers,frames:pending.length}
  }
  // Keep the stale check independent of temporary IDs for an uninitialized library.
  const signature=JSON.stringify([initialId===proposed?null:initialId,row.id,file.id,base.stamp,
    base.native,base.tags,base.performers,base.field,base.context.definitions,base.context.registry])
  const baseline=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature)))).join('.')
  return {artwork,baseline,knownPeople,context:base.context,mappings:base.mappings,draft:openScene(base,detached,true),metadata:{...native,urls:[...native.urls]},tagOptions,review}
}

export type EditSession=Awaited<ReturnType<typeof beginEdit>>
export type SceneReview=Awaited<ReturnType<EditSession['review']>>
