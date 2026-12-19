import {sceneSchema,type Scene,type Definition} from '../../core/model'
import {validateDomain} from '../../core/validate'
import {changes,type Metadata} from '../../core/sceneEdit'
import {openScene,sorted,same,type Catalog,type Decision} from '../../core/sync'
import {registrySchema} from '../../core/taxonomy'
import {assets,type Upload} from './artwork'
import {adapter,type SceneDetail,type Named} from './probe'
import {stashTransport,taxonomyRepository} from './taxonomy'
import {synchronizer} from './sync'

const key='smx.scene.v1'

export function sceneDocument(row:SceneDetail) {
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

function linked(doc:Scene|null) {
  if(!doc) return []
  return sorted([
    ...doc.characters.flatMap(c=>c.performerId?[c.performerId]:[]),
    ...doc.assignments.flatMap(a=>Object.values(a.slots).flat())
      .concat(doc.reviewStates.map(s=>s.entity)).filter(r=>r.type==='performer').map(r=>r.id)
  ])
}

export async function beginEdit(row:SceneDetail,paths:ReadonlySet<string>,signal:AbortSignal) {
  const send=stashTransport(signal)
  const api=adapter(send)
  const existing=sceneDocument(row)
  const file=row.files[0]
  if(!file) throw Error('A primary file is required for editing.')
  const referenceKeys=new Set(existing?[
    ...existing.assignments.map(a=>a.tagKey),...existing.externalNativeTagKeys,
    ...existing.reviewStates.flatMap(r=>r.status==='answered'?r.excludedTagKeys:[])
  ]:[])
  const proposed=crypto.randomUUID()
  let initialId:string|undefined
  const detached=sorted(existing?.characters.flatMap(c=>
    c.performerId && !row.performers.some(p=>p.id===c.performerId)?[c.performerId]:[])??[])
  const retained=linked(existing).filter(id=>!detached.includes(id))
  let people=retained
  async function registry() {
    const response=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
    const state=registrySchema.parse(response.runPluginOperation)
    if(state.pending) throw Error('Finish the pending taxonomy operation first.')
    if(existing && !state.instanceId) throw Error('Scene registry missing. Restore the matching registry before editing.')
    return state
  }
  async function catalog():Promise<Catalog> {
    const entries=referenceKeys.size?await taxonomyRepository(send,paths).read():null
    const state=entries?.registry??await registry()
    if(state.pending || (existing && !state.instanceId)) throw Error('Registry unavailable or pending.')
    const instanceId=state.instanceId??proposed
    initialId??=instanceId
    if(initialId!==instanceId) throw Error('Registry changed. Reload this scene.')
    const definitions:Definition[]=[]
    const mappings:Catalog['mappings']=[]
    for(const tag of entries?.tags??[]) {
      const ext=tag.extension
      if(!ext?.catalogKey || !referenceKeys.has(ext.catalogKey)) continue
      mappings.push({key:ext.catalogKey,instanceId,tagId:tag.id})
      definitions.push({key:ext.catalogKey,displayName:tag.name,revision:ext.definitionRevision,
        primaryCategoryId:ext.primary??'uncategorized',secondaryCategoryIds:ext.secondary,
        nativeParentKey:null,signatures:ext.signatures})
    }
    return {mappings,context:{instanceId,sceneId:row.id,fileId:file.id,
      durationSeconds:file.duration||undefined,performerIds:people,
      registry:{schema_version:1,songs:[],recordings:[]},definitions:{schema_version:1,definitions}}}
  }
  const sync=synchronizer(api,catalog)
  const base=await sync.read()
  if(!same(base.native,{title:row.title,date:row.date,director:row.director,code:row.code,
    rating100:row.rating100,organized:row.organized,details:row.details}) ||
    base.stamp!==row.updated_at || base.field!==row.custom_fields[key] ||
    !same(base.performers,sorted(row.performers.map(p=>p.id))) || !same(base.tags,sorted(row.tags.map(t=>t.id))))
    throw Error('Scene changed. Reload before editing.')
  const original=openScene(base,detached)
  const native=base.native!
  async function review(draft:Scene,metadata:Metadata,uploads:Upload[],restore:string[]=[]) {
    // Newly selected IDs are additional lookup requirements, never a rebase of scene state.
    const decisions:Decision[]=detached.map(nativeId=>{
      const wanted=draft.characters.some(c=>c.performerId===nativeId)
      if(wanted && !restore.includes(nativeId)) throw Error('Re-link or resolve missing performer #'+nativeId+' before saving.')
      return {kind:'performer',nativeId,action:wanted?'restore':'accept-removal'}
    })
    people=sorted([...retained,...linked(draft)])
    const snapshot={...base,context:{...base.context,performerIds:people}}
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
    const ids=new Set([...draft.characters,...draft.appearances].flatMap(c=>c.references?.map(r=>r.assetId)??[]))
    const pending=uploads.filter(u=>ids.has(u.key))
    const initialize=initialId===proposed && plan.writeDocument
    async function save(){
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
    return {save,initialize,changes:changes(original,plan.next,native,metadata),
      tags:plan.tags,performers:plan.performers,frames:pending.length}
  }
  return {draft:openScene(base,detached),metadata:{...native},review}
}

export type EditSession=Awaited<ReturnType<typeof beginEdit>>
export type SceneReview=Awaited<ReturnType<EditSession['review']>>
