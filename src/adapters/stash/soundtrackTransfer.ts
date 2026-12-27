import {z} from 'zod'
import {type Registry} from '../../core/model'
import {same} from '../../core/sync'
import {assets,png,type Upload} from './artwork'
import {registrySchema as taxonomySchema} from '../../core/taxonomy'
import {adapter} from './probe'
import {stashTransport} from './taxonomy'
import {soundtrackScenes,soundtrackRegistrySchema as registrySchema} from './songs'

const linksSchema=z.array(z.strictObject({sceneId:z.string(),fileId:z.string(),usageId:z.string(),recordingId:z.string()}))
const archiveSchema=z.strictObject({
  version:z.literal(1),instanceId:z.string().nullable(),registry:registrySchema,links:linksSchema,
  artwork:z.array(z.strictObject({key:z.string().regex(/^png:[a-f0-9]{64}$/),data:z.string().max(1500000)}))
})
function referencedArtwork(registry:Registry) {
  return [...new Set([...registry.songs,...registry.recordings].flatMap(r=>r.artwork?[r.artwork]:[]))].sort()
}
async function instance(signal:AbortSignal){
  const api=adapter(stashTransport(signal))
  const {runPluginOperation}=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
  return taxonomySchema.parse(runPluginOperation).instanceId
}
async function links(signal:AbortSignal,instanceId:string|null,registry:Registry) {
  const {rows,incomplete}=await soundtrackScenes(signal,{instanceId,registry})
  if(incomplete) throw Error('Unsupported, mismatched or dangling scene evidence prevents checking soundtrack references.')
  return rows.flatMap(({doc})=>doc.songUsages.flatMap(u=>u.identityStatus==='identified'?
    [{sceneId:doc.sceneId,fileId:doc.fileId,usageId:u.id,recordingId:u.recordingId}]:[]))
}
export async function exportSoundtrack(registry:Registry,signal:AbortSignal) {
  const storage=assets(stashTransport(signal))
  const artwork:Upload[]=[]
  for(const key of referencedArtwork(registry)) artwork.push({key,data:(await storage.get(key)).slice(png.length)})
  const instanceId=await instance(signal)
  const references=await links(signal,instanceId,registry)
  if(references.some(r=>!registry.recordings.some(rec=>rec.id===r.recordingId)))
    throw Error('Catalog references do not resolve. Restore the matching registry.')
  return {version:1,instanceId,registry,links:references,artwork}
}
export async function prepareSoundtrackImport(raw:unknown,current:Registry,signal:AbortSignal) {
  const archive=archiveSchema.parse(raw)
  const instanceId=await instance(signal)
  if(archive.instanceId!==instanceId) throw Error('Archive belongs to a different instance. Restore the matching taxonomy or map references first.')
  const expected=referencedArtwork(archive.registry)
  if(!same(expected,archive.artwork.map(u=>u.key).sort())) throw Error('Missing or duplicate artwork in archive.')
  function merge<T extends {id:string}>(base:T[],incoming:T[]) {
    const next=[...base]
    for(const row of incoming) {
      const match=base.find(r=>r.id===row.id)
      if(match&&!same(match,row)) throw Error('Catalog ID collision: '+row.id+'. Resolve the record in the source catalog before import.')
      if(!match) next.push(row)
    }
    return next
  }
  const registry=registrySchema.parse({...current,songs:merge(current.songs,archive.registry.songs),
    recordings:merge(current.recordings,archive.registry.recordings)})
  // Existing usages may refer to records restored by this reviewed archive,
  // so validate scene evidence against the merged candidate before committing.
  const actual=await links(signal,instanceId,registry)
  if(archive.links.some(link=>!actual.some(r=>same(r,link))))
    throw Error('Scene, file or usage mapping differs. Restore the matching scenes before importing this catalog.')
  return {registry,artwork:archive.artwork}
}
