import { assets,digest,nativeImage,type Upload } from './artwork'
import { adapter, type Request, type Wire } from './probe'
import {checkDefinitionImpact} from './tagUsage'
import { equal, extensionSchema, indexLibrary, indexSnapshot, plan, registrySchema, tagSchema,
  type Journal, type Registry, type Snapshot, type Tag } from '../../core/taxonomy'

const field='smx.tag.v1'
export function stashTransport(signal?:AbortSignal) {
  return async (request:Request):Promise<Wire>=>{
    const response=await fetch(new URL('../../../graphql',location.href),{
      method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify(request)
    })
    if(response.status===401 || response.status===403) throw Error('Permission denied. Sign in through Classic Stash.')
    return {status:response.status,body:response.ok?await response.json():null}
  }
}

function matches(actual:Tag,expected:Tag) {
  return equal({...actual,stamp:expected.stamp},expected)
}

export function taxonomyRepository(send:(request:Request)=>Promise<Wire>,paths:ReadonlySet<string>) {
  const api=adapter(send)
  const artwork=assets(send)
  async function registry(value?:Registry) {
    const args=value?{mode:'taxonomy.commit',document:JSON.stringify(value)}:{mode:'taxonomy.read'}
    const response=(await api('Operation',{plugin:'smx',args})).runPluginOperation
    if(response && typeof response==='object' && 'conflict' in response) throw Error('Registry changed. Reload and review.')
    const result=registrySchema.parse(response)
    if(value && !equal(value,result)) throw Error('Unexpected registry result')
    return result
  }

  async function page(number:number,id?:string) {
    const {count,tags}= (await api('TaxonomyTags',{page:number,ids:id?[id]:undefined})).findTags
    return {count,rows:tags.map(row=>{
      const {[field]:raw,...other}=row.custom_fields
      try {
        if(raw!==undefined && typeof raw!=='string') throw Error()
        const tag=tagSchema.parse({id:row.id,name:row.name,description:row.description,
          nativeImage:!!row.image_path && !new URL(row.image_path,'http://localhost').searchParams.has('default'),
          stamp:row.updated_at,parents:row.parents.map(p=>p.id).sort(),
          extension:raw===undefined?null:extensionSchema.parse(JSON.parse(raw))})
        return {tag,other:Object.entries(other).sort(([a],[b])=>a.localeCompare(b))}
      } catch {
        throw Error('Cannot safely read tag '+row.id+'. Check its SMX field version and contents in Classic Stash.')
      }
    })}
  }

  async function read():Promise<Snapshot> {
    await api('Version',{})
    const state=await registry()
    const tags:Tag[]=[]
    let total:number|undefined
    for(let n=1; ;n++) {
      const {rows,count}=await page(n)
      if((total!==undefined && count!==total) || (!rows.length && tags.length<count))
        throw Error('Incomplete tag list. Reload before editing.')
      total=count
      tags.push(...rows.map(r=>r.tag))
      if(tags.length===count) break
      if(tags.length>count) throw Error('Tag list changed during loading')
    }
    const snapshot={registry:state,categories:state.categories,tags}
    indexSnapshot(snapshot,paths)
    return snapshot
  }

  async function reread(base:Snapshot) {
    const latest=await read()
    if(!equal(base,latest)) throw Error('Stale snapshot. Changes were detected. Keep your draft and review the current library.')
  }

  async function single(id:string) {
    const {rows}=await page(1,id)
    if(rows.length!==1 || rows[0].tag.id!==id) throw Error('Tag no longer available')
    return rows[0]
  }

  // A journal records intent only. Never replay automatically on load or on a timeout.
  async function complete(state:Registry) {
    const pending=state.pending!
    for(const {before,after} of pending.writes) {
      const fresh=await single(before.id)
      const key=after.extension!.artwork
      const changed=(before.extension?.artwork??null)!==key
      if(matches(fresh.tag,after)) {
        if(changed && key) await verifyImage(fresh.tag,key)
        continue
      }
      if(!equal(fresh.tag,before) || !equal(await registry(),state))
        throw Error('Conflict on '+before.name+'. No further tags written.')
      const image=changed && key?await artwork.get(key):undefined
      await api('TagWrite',{input:{
        id:before.id,
        ...(changed && {image:image??''}),
        ...(before.name!==after.name && {name:after.name}),
        ...(before.description!==after.description && {description:after.description??''}),
        custom_fields:{partial:{[field]:JSON.stringify(after.extension)}}
      }}).catch(error=>{
        if(changed) throw Error('Stash did not confirm the image update. Check the tag before resuming. On Windows, a recently written image can stay locked until Stash restarts.')
        throw error
      })
      const verified=await single(before.id)
      if(changed && key) await verifyImage(verified.tag,key)
      if(!matches(verified.tag,after) || !equal(verified.other,fresh.other))
        throw Error('Partial write detected on '+before.name+'. Review the pending operation.')
    }
    const check=await read()
    const actual=new Map(check.tags.map(t=>[t.id,t]))
    if(!equal(check.registry,state) || pending.writes.some(w=>!actual.has(w.after.id) || !matches(actual.get(w.after.id)!,w.after)))
      throw Error('Verification conflict. Check the pending changes.')
    indexLibrary({...check,categories:pending.categories},state.instanceId,paths)
    return finish(state,pending.categories)
  }

  async function verifyImage(tag:Tag,key:string) {
    const url=nativeImage(tag)
    if(!url) throw Error('Missing native image')
    const response=await fetch(url,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store'})
    if(!response.ok || await digest(await response.arrayBuffer())!==key)
      throw Error('Classic Stash image verification failed')
  }

  async function finish(state:Registry,categories:Registry['categories']) {
    const saved=await registry({...state,categories,pending:null,revision:state.revision+1})
    const verified=await read()
    if(!equal(verified.registry,saved)) throw Error('Registry verification failed. Reload to review.')
    return verified
  }

  async function check(proposal:ReturnType<typeof plan>,instanceId:string) {
    const keep=await checkDefinitionImpact(api,proposal.writes,proposal.tags,proposal.categories,instanceId)
    if(!keep.size) return proposal
    const writes=proposal.writes.map(write=>keep.has(write.after.id)?{...write,after:{
      ...write.after,extension:{...write.after.extension!,definitionRevision:write.before.extension!.definitionRevision}
    }}:write)
    const updated=new Map(writes.map(write=>[write.after.id,write.after]))
    return {...proposal,writes,tags:proposal.tags.map(tag=>updated.get(tag.id)??tag)}
  }

  async function save(base:Snapshot,proposal:ReturnType<typeof plan>,instanceId:string,upload?:Upload):Promise<Snapshot> {
    if(base.registry.pending || (base.registry.instanceId && base.registry.instanceId!==instanceId))
      throw Error('Unresolved operation or instance mismatch')
    indexLibrary(proposal,instanceId,paths)
    await reread(base)
    const checked=await check(proposal,instanceId)
    if(!equal(checked.writes,proposal.writes)) throw Error('Assignment usage changed. Review the definition again.')
    if(upload) await artwork.put(upload)
    if(proposal.create) {
      const draft=proposal.create
      plan(base,{type:'create',value:draft},instanceId,paths)
      // Only Stash can allocate the native ID required by the versioned extension.
      const {id}=(await api('TagCreate',{input:{name:draft.name,description:draft.description}})).tagCreate
      const fresh=await read()
      const native=fresh.tags.find(t=>t.id===id)
      if(!native || native.name!==draft.name || (native.description??'')!==(draft.description??'') ||
        native.extension || native.parents.length ||
        !equal({...fresh,tags:fresh.tags.filter(t=>t.id!==id)},base))
        throw Error('Library changed during tag creation.')
      const value={...native,extension:{...draft.extension!,tagId:id}}
      const update=plan(fresh,{type:'tags',values:[value]},instanceId,paths)
      return save(fresh,update,instanceId)
    }
    const state={...base.registry,instanceId}
    if(!proposal.writes.length) return finish(state,proposal.categories)
    const pending:Journal={id:crypto.randomUUID(),categories:proposal.categories,writes:proposal.writes}
    const staged=await registry({...state,revision:state.revision+1,pending})
    return complete(staged)
  }

  async function recover(base:Snapshot,action:'resume'|'abandon') {
    const state=base.registry
    const pending=state.pending
    if(!pending) throw Error('No pending operation')
    await reread(base)
    if(action==='abandon') {
      indexLibrary(base,state.instanceId,paths)
      return finish(state,state.categories)
    }
    const planned=new Map(pending.writes.map(w=>[w.before.id,w.after]))
    if(planned.size!==pending.writes.length || pending.writes.some(w=>w.before.id!==w.after.id ||
      !equal(w.before.parents,w.after.parents) || w.after.extension?.revision!==(w.before.extension?.revision??0)+1))
      throw Error('Invalid operation. Review the registry.')
    const future={categories:pending.categories,tags:base.tags.map(t=>planned.get(t.id)??t)}
    indexLibrary(future,state.instanceId,paths)
    if(!state.instanceId) throw Error('Missing registry instance.')
    const keep=await checkDefinitionImpact(api,pending.writes,future.tags,future.categories,state.instanceId)
    if(pending.writes.some(({before,after})=>keep.has(after.id) && before.extension?.definitionRevision!==after.extension?.definitionRevision))
      throw Error('Assignment usage changed. Close the pending operation and review the definition again.')
    return complete(state)
  }
  return {read,check,save,recover}
}
