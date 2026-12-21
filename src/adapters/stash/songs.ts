import {registrySchema,type Registry} from '../../core/model'
import {adapter} from './probe'
import {stashTransport} from './taxonomy'
import {pageVariables} from './scenes'
import {same} from '../../core/sync'
import {sceneDocument} from './sceneEdit'

export const soundtrackRegistrySchema=registrySchema.refine(r=>new Set(r.songs.map(s=>s.id)).size===r.songs.length &&
  new Set(r.recordings.map(s=>s.id)).size===r.recordings.length &&
  r.recordings.every(rec=>r.songs.some(s=>s.id===rec.songId)), 'Duplicate or missing soundtrack identity')

export async function songs(signal?:AbortSignal, value?:Registry) {
  const api=adapter(stashTransport(signal))
  const result=(await api('Operation',{plugin:'smx',args:value?
    {mode:'songs.commit',document:JSON.stringify(soundtrackRegistrySchema.parse(value))}:{mode:'songs.read'}})).runPluginOperation
  if(result && typeof result==='object' && 'conflict' in result) throw Error('Song catalog changed. Reload and review.')
  const saved=soundtrackRegistrySchema.parse(result)
  if(value&&!same(saved,soundtrackRegistrySchema.parse(value))) throw Error('Catalog write could not be verified. Reload and compare.')
  return saved
}

export async function soundtrackScenes(signal:AbortSignal) {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const rows=[]
  let total:number|undefined,loaded=0,incomplete=0
  for(let page=1;;page++) {
    const {findScenes:batch}=await api('SearchPage',pageVariables({search:'',sort:'Newest ID',tags:[],performers:[],page,limit:40}))
    total??=batch.count
    if(total!==batch.count || batch.scenes.length!==Math.min(40,total-loaded)) throw Error('Scene list changed. Reload.')
    for(const row of batch.scenes) {
      try {
        const doc=sceneDocument(row)
        if(doc) rows.push({row,doc})
      } catch {incomplete++}
    }
    loaded+=batch.scenes.length
    if(loaded===total) return {rows,incomplete}
  }
}
