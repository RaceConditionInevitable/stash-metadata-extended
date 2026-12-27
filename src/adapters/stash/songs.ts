import {registrySchema,type Registry} from '../../core/model'
import {registrySchema as taxonomyRegistrySchema} from '../../core/taxonomy'
import {adapter,type Scene as NativeSceneRow} from './probe'
import {stashTransport} from './taxonomy'
import {pageVariables} from './scenes'
import {same} from '../../core/sync'
import {sceneDocument} from './sceneEdit'

export const soundtrackRegistrySchema=registrySchema.refine(r=>new Set(r.songs.map(s=>s.id)).size===r.songs.length &&
  new Set(r.recordings.map(s=>s.id)).size===r.recordings.length &&
  r.recordings.every(rec=>r.songs.some(s=>s.id===rec.songId)), 'Duplicate or missing soundtrack identity')

export type SoundtrackRow = NativeSceneRow & {custom_fields:Record<string,unknown>}
export type SoundtrackSceneIssue = {
  sceneId:string
  reason:'invalid-document'|'instance-mismatch'|'duplicate-usage'|'missing-recording'
}
export type SoundtrackEvidence = {
  rows:{row:SoundtrackRow;doc:NonNullable<ReturnType<typeof sceneDocument>>}[]
  incomplete:number
  issues:SoundtrackSceneIssue[]
}

export async function soundtrackInstance(signal?:AbortSignal) {
  const api=adapter(stashTransport(signal))
  const result=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
  return taxonomyRegistrySchema.parse(result.runPluginOperation).instanceId
}

async function readCatalog(signal?:AbortSignal) {
  const api=adapter(stashTransport(signal))
  const result=(await api('Operation',{plugin:'smx',args:{mode:'songs.read'}})).runPluginOperation
  return soundtrackRegistrySchema.parse(result)
}

export async function songs(signal?:AbortSignal, value?:Registry) {
  const expected=value?soundtrackRegistrySchema.parse(value):undefined
  if(!expected) return readCatalog(signal)
  const api=adapter(stashTransport(signal))
  let result:unknown
  try {
    result=(await api('Operation',{plugin:'smx',args:{
      mode:'songs.commit',document:JSON.stringify(expected)
    }})).runPluginOperation
  } catch(error) {
    // A lost acknowledgment may still have committed the exact document.
    // Re-read instead of blindly repeating the revision-guarded write.
    try {
      const fresh=await readCatalog(signal)
      if(same(fresh,expected)) return fresh
    } catch { /* Report the original write failure below. */ }
    throw error
  }
  if(result && typeof result==='object' && 'conflict' in result) throw Error('Song catalog changed. Reload and review.')
  const saved=soundtrackRegistrySchema.parse(result)
  if(!same(saved,expected)) throw Error('Catalog write could not be verified. Reload and compare.')
  return saved
}

export function inspectSoundtrackEvidence(
  rows:readonly SoundtrackRow[], instanceId:string|null,
  recordings?:ReadonlySet<string>
):SoundtrackEvidence {
  const valid: SoundtrackEvidence['rows']=[]
  const issues: SoundtrackSceneIssue[]=[]
  for(const row of rows) {
    let doc
    try { doc=sceneDocument(row) }
    catch {
      issues.push({sceneId:row.id,reason:'invalid-document'})
      continue
    }
    if(!doc) continue
    if(!instanceId || doc.instanceId!==instanceId) {
      issues.push({sceneId:row.id,reason:'instance-mismatch'})
      continue
    }
    const seen=new Set<string>()
    let duplicate=false
    for(const usage of doc.songUsages) {
      if(seen.has(usage.id)) { duplicate=true; break }
      seen.add(usage.id)
    }
    if(duplicate) {
      issues.push({sceneId:row.id,reason:'duplicate-usage'})
      continue
    }
    if(recordings && doc.songUsages.some(usage =>
      usage.identityStatus==='identified' && !recordings.has(usage.recordingId))) {
      issues.push({sceneId:row.id,reason:'missing-recording'})
      continue
    }
    valid.push({row,doc})
  }
  return {rows:valid,incomplete:issues.length,issues}
}

export async function soundtrackScenes(
  signal:AbortSignal,
  expected?:{instanceId?:string|null;registry?:Registry}
):Promise<SoundtrackEvidence> {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const instanceId=expected && 'instanceId' in expected ? expected.instanceId : await soundtrackInstance(signal)
  const recordings=expected?.registry?new Set(expected.registry.recordings.map(r=>r.id)):undefined
  const source:SoundtrackRow[]=[]
  const seen=new Set<string>()
  let total:number|undefined,loaded=0
  for(let page=1;;page++) {
    const {findScenes:batch}=await api('SearchPage',pageVariables({search:'',sort:'Newest ID',tags:[],performers:[],page,limit:40}))
    total??=batch.count
    if(total!==batch.count || batch.scenes.length!==Math.min(40,total-loaded)) throw Error('Scene list changed. Reload.')
    for(const row of batch.scenes) {
      if(seen.has(row.id)) throw Error('Repeated scene in library. Reload.')
      seen.add(row.id)
      source.push(row as SoundtrackRow)
    }
    loaded+=batch.scenes.length
    if(loaded===total) return inspectSoundtrackEvidence(source,instanceId??null,recordings)
  }
}
