import {z} from 'zod'
import {adapter} from './probe'
import {stashTransport,taxonomyRepository} from './taxonomy'
import {inspectSoundtrackEvidence,songs,type SoundtrackRow} from './songs'
import type {RuleConfig} from '../../core/rules/config'
import {pageVariables,title} from './scenes'
import {rulesForScene} from './rules'
import {scenePageIdentity} from './sceneEdit'
import {relationshipKeys} from '../../core/facts'
import {questionnaire} from '../../core/questionnaire'
import {summarize} from '../../core/completeness'
import {characterIdentification} from '../../core/identification'
import {unknownUsages} from '../../core/soundtrack'
import {sceneSchema,type Context,type Scene} from '../../core/model'
import {same} from '../../core/sync'

const nativeId=z.string().regex(/^[1-9]\d*$/)
const queueSchema=z.strictObject({
  version:z.literal(1),revision:z.int().nonnegative(),
  profile:z.string().min(1).max(512),ids:nativeId.array().max(20000),
  cursor:z.int().nonnegative()
}).refine(q=>new Set(q.ids).size===q.ids.length && q.cursor<=q.ids.length)
export type Queue=z.infer<typeof queueSchema>

export class QueueWriteRetry extends Error {}
export class QueueWriteConflict extends Error {}

export async function queueState(signal:AbortSignal,next?:Queue) {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const read=async()=>queueSchema.parse((await api('Operation',{plugin:'smx',args:{mode:'queue.read'}})).runPluginOperation)
  if(!next) return read()
  const expected=queueSchema.parse(next)
  const before=await read()
  if(expected.revision!==before.revision+1)
    throw new QueueWriteConflict('Queue changed in another tab. Refresh and review.')
  let value:unknown
  try {
    value=(await api('Operation',{plugin:'smx',args:{
      mode:'queue.commit',document:JSON.stringify(expected)
    }})).runPluginOperation
  } catch(error) {
    let fresh:Queue
    try {fresh=await read()}
    catch {throw error}
    if(same(fresh,expected)) return fresh
    if(same(fresh,before))
      throw new QueueWriteRetry('Queue was not changed. Review and retry the saved queue update.')
    throw new QueueWriteConflict('Queue changed or could not be verified. Reload and review.')
  }
  if(value && typeof value==='object' && 'conflict' in value)
    throw new QueueWriteConflict('Queue changed in another tab. Refresh and review.')
  const result=queueSchema.parse(value)
  if(!same(result,expected)) throw new Error('Queue write could not be verified.')
  return result
}

export type ProgressIdentification={
  unknownCharacters:number
  unknownSongs:number
  incompleteCharacters:number
  incompleteSongs:number
}
export type ProgressRow={
  id:string
  title:string
  screenshot?:string|null
  summary?:ReturnType<typeof summarize>
  queueSummary?:ReturnType<typeof summarize>
  queueError?:string
  error?:string
}

export async function progressRows(
  paths:ReadonlySet<string>,profile:string,config:RuleConfig,signal:AbortSignal,
  notify:(loaded:number,total:number)=>void,extraProfile?:string
) {
  const library=await taxonomyRepository(stashTransport(signal),paths).read()
  if(library.registry.pending) throw Error('Finish the pending taxonomy operation first.')
  const soundtrack=await songs(signal)
  if(!config.profiles.some(p=>p.id===profile)) throw Error('Profile no longer exists')
  const extraValid=extraProfile&&config.profiles.some(p=>p.id===extraProfile)?extraProfile:undefined
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const rows:ProgressRow[]=[]
  const raw:SoundtrackRow[]=[]
  const docs:(Scene|null|undefined)[]=[]
  const seen=new Set<string>()
  let total:number|undefined
  for(let page=1;;page++) {
    signal.throwIfAborted()
    const {findScenes:batch}=await api('SearchPage',pageVariables({search:'',sort:'Newest ID',page,limit:40,tags:[],performers:[]}))
    total??=batch.count
    if(total!==batch.count || batch.scenes.length!==Math.min(40,total-rows.length)) throw Error('Library changed during scan. Refresh.')
    for(const item of await scenePageIdentity(batch.scenes,library.registry.instanceId,signal)) {
      const {row,doc,people,native,detached}=item
      if(seen.has(row.id)) throw Error('Library changed during scan. Refresh.')
      seen.add(row.id)
      raw.push(row as SoundtrackRow)
      docs.push(doc)
      const info:ProgressRow={id:row.id,title:title(row),screenshot:row.paths.screenshot}
      try {
        const file=row.files[0]
        if(!file) throw Error('No primary file')
        if(doc===undefined) throw Error('Unsupported or mismatched scene data.')
        if(detached) throw Error('Resolve missing native performer links before evaluating progress.')
        const instanceId=library.registry.instanceId??'uninitialized'
        if(doc && (!library.registry.instanceId || doc.instanceId!==instanceId)) throw Error('Scene registry mismatch')
        const key=relationshipKeys(doc)
        const sceneRules=rulesForScene(config,library.tags.map(t=>({tagId:t.id,key:key(t.id,t.extension?.catalogKey??null)})))
        const definitions=library.tags.flatMap(t=>t.extension?[{
          key:key(t.id,t.extension.catalogKey),displayName:t.name,revision:t.extension.definitionRevision,
          primaryCategoryId:t.extension.primary??'uncategorized',secondaryCategoryIds:t.extension.secondary,
          nativeParentKey:null,signatures:t.extension.signatures
        }]:[])
        const context:Context={instanceId,sceneId:row.id,fileId:file.id,durationSeconds:file.duration||undefined,
          performerIds:people.map(p=>p.id),nativePerformerIds:native,
          registry:soundtrack,definitions:{schema_version:1,definitions}}
        const scene=doc??sceneSchema.parse({schema_version:1,revision:0,instanceId,sceneId:row.id,fileId:file.id,
          characters:[],appearances:[],songUsages:[],assignments:[],externalNativeTagKeys:[],reviewStates:[]})
        const evaluate=(name:string)=>summarize(questionnaire(scene,context,name,sceneRules,library.categories,true,people))
        info.summary=evaluate(profile)
        if(extraValid){
          if(extraValid===profile) info.queueSummary=info.summary
          else try {info.queueSummary=evaluate(extraValid)}
          catch(e){info.queueError=e instanceof Error?e.message:'Cannot evaluate saved queue profile'}
        }
      } catch(e) {info.error=e instanceof Error?e.message:'Cannot evaluate scene'}
      rows.push(info)
    }
    notify(rows.length,total)
    if(rows.length===total) {
      const questions=new Set(config.profiles.find(p=>p.id===profile)?.questions)
      const characters=characterIdentification(docs)
      const evidence=inspectSoundtrackEvidence(raw,library.registry.instanceId,
        new Set(soundtrack.recordings.map(recording=>recording.id)))
      const identification:ProgressIdentification={
        unknownCharacters:characters.unknownCharacters,
        unknownSongs:unknownUsages(evidence.rows).length,
        incompleteCharacters:characters.incompleteCharacters,
        incompleteSongs:evidence.incomplete
      }
      return {rows,scopes:[...new Set(config.questions.filter(q=>questions.has(q.id)&&!q.archived).map(q=>q.context))],identification}
    }
  }
}

// A restricted native batch operation uses the same read, compare, write and
// verify pattern as individual scene saves. Only the reviewed field is sent.
export async function stageOrganized(id:string,value:boolean,signal:AbortSignal) {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const read=async()=>{
    const {findScene}=await api('Sync',{scene:id})
    if(findScene.id!==id) throw Error('Unexpected scene')
    return findScene
  }
  const before=await read()
  const save=async()=>{
    const current=await read()
    if(!same(current,before)) throw Error('Scene changed since review. Stage this item again.')
    if(before.organized===value) return
    try {await api('SceneWrite',{input:{id,organized:value}})} catch { /* Verify uncertain writes. */ }
    const observed=await read()
    if(!observed || !same(observed,{...before,organized:value,updated_at:observed.updated_at})) {
      throw Error('Write could not be verified. Reload and review this item.')
    }
  }
  return {id,before:before.organized,after:value,save}
}
