import {songs} from './songs'
import {z} from 'zod'
import {expression,evaluateSearch,missingReference,searchIndex,type Expression,type SearchTrace} from '../../core/search'
import {validateDomain} from '../../core/validate'
import {relationshipKeys} from '../../core/facts'
import {adapter,type Scene} from './probe'
import {scenePageIdentity} from './sceneEdit'
import {pageVariables,sorts,type Criteria} from './scenes'
import {stashTransport,taxonomyRepository} from './taxonomy'

const named=z.strictObject({id:z.string().regex(/^[1-9]\d*$/),name:z.string()})
export const querySchema=z.strictObject({
  version:z.literal(1),search:z.string(),sort:z.enum(sorts),
  tags:named.array(),performers:named.array(),advanced:expression
})
export type Query=z.infer<typeof querySchema>
const savedSchema=z.strictObject({version:z.literal(1),revision:z.int().nonnegative(),
  items:z.array(z.strictObject({id:z.uuid(),name:z.string().trim().min(1).max(100),query:querySchema})).max(256)
}).refine(doc=>new Set(doc.items.map(i=>i.id)).size===doc.items.length)
export type Saved=z.infer<typeof savedSchema>
export async function savedSearches(value?:Saved,signal?:AbortSignal) {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const args=value?{mode:'search.commit',document:JSON.stringify(savedSchema.parse(value))}:{mode:'search.read'}
  const {runPluginOperation}=await api('Operation',{plugin:'smx',args})
  const result=savedSchema.parse(runPluginOperation)
  if(value && JSON.stringify(result)!==JSON.stringify(savedSchema.parse(value))) throw Error('Registry changed')
  return result
}

export async function searchLibrary(paths:ReadonlySet<string>,signal:AbortSignal) {
  const library=await taxonomyRepository(stashTransport(signal),paths).read()
  if(library.registry.pending) throw Error('Pending taxonomy change')
  const soundtrack=await songs(signal)
  return {...library,soundtrack,index:searchIndex(library,library.registry.instanceId,paths,soundtrack)}
}
export class MissingFilter extends Error {}

// Keep only the requested window. Never project a contextual predicate into
// a native filter, even for positive terms (the native projection can drift).
export async function exactPage(criteria:Criteria,query:Expression,paths:ReadonlySet<string>,
  signal:AbortSignal,progress:(loaded:number,total:number)=>void) {
  const {index,registry,tags,soundtrack}=await searchLibrary(paths,signal)
  const api=adapter(stashTransport(signal))
  if(query.terms.some(t=>missingReference(index,t))||criteria.tags.some(t=>!index.tags.has(t.id)))
    throw new MissingFilter()
  const performers=new Set([...criteria.performers.map(p=>p.id),
    ...query.terms.flatMap(t=>t.kind==='performer'?[t.value]:[])])
  for(const id of performers) if(!(await api('ScenePerformer',{id})).findPerformer) throw new MissingFilter()
  if(!query.terms.length) return (await api('ScenePage',pageVariables(criteria))).findScenes
  const scenes:Scene[]=[]
  const explanations:Record<string,SearchTrace>={}
  let count=0, incomplete=0,loaded=0,total:number|undefined
  const offset=(criteria.page-1)*criteria.limit
  const definitions=tags.flatMap(t=>t.extension?[{id:t.id,name:t.name,ext:t.extension}]:[])
  for(let page=1; ;page++) {
    signal.throwIfAborted()
    const {findScenes:batch}=await api('SearchPage',pageVariables({...criteria,page,limit:40}))
    total??=batch.count
    if(total!==batch.count || batch.scenes.length!==Math.min(40,total-loaded)) throw Error('List changed')
    if(new Set(batch.scenes.map(r=>r.id)).size!==batch.scenes.length) throw Error('Repeated scene')
    for(const {row,doc,people,native,detached} of await scenePageIdentity(batch.scenes,registry.instanceId,signal)) {
      let match:boolean|'unknown'='unknown'
      let trace:SearchTrace|undefined
      try {
        if(doc && registry.instanceId && !detached) {
          const key=relationshipKeys(doc)
          const checked=validateDomain(doc,{sceneId:row.id,fileId:doc.fileId,instanceId:registry.instanceId,
            durationSeconds:row.files[0]?.duration||undefined,performerIds:people.map(p=>p.id),
            registry:soundtrack,
            definitions:{schema_version:1,definitions:definitions.map(({id,name,ext})=>({
              key:key(id,ext.catalogKey),displayName:name,revision:ext.definitionRevision,
              primaryCategoryId:ext.primary??'uncategorized',secondaryCategoryIds:ext.secondary,
              nativeParentKey:null,signatures:ext.signatures
            }))}})
          if(checked.ok) {
            checked.scene.durationSeconds??=row.files[0]?.duration||undefined
            match=evaluateSearch(checked.scene,query,index,undefined,{people,native})
            if(match===true&&count>=offset&&scenes.length<criteria.limit){trace={result:true,contexts:[]};evaluateSearch(checked.scene,query,index,trace,{people,native})}
          }
        } else if(doc===null && query.scope==='scene' && query.terms.every(t=>t.kind==='missing')) {
          match=query.quantifier!=='none'
          if(match)trace={result:true,contexts:[{subject:{type:'scene',id:row.id},label:'Scene',result:true,conditions:query.terms.map(()=>({result:true,evidence:[{subject:{type:'scene',id:row.id},label:'Scene',reason:'No SMX scene document recorded'}]}))}]}
        }
      } catch { /* Unsupported scene documents remain visible in the incomplete count. */ }
      if(match==='unknown') incomplete++
      if(match===true && count++>=offset && scenes.length<criteria.limit){scenes.push(row);if(trace)explanations[row.id]=trace}
    }
    loaded+=batch.scenes.length
    progress(loaded,total)
    if(loaded===total) return {count,scenes,incomplete,index,explanations}
  }
}
