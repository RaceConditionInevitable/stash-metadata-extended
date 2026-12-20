import {identities,type Identity} from '../../core/characters'
import {registrySchema} from '../../core/taxonomy'
import {adapter,type CharacterSource} from './probe'
import {stashTransport} from './taxonomy'
import {sceneDocument} from './sceneEdit'
import {title} from './scenes'

export async function characterLibrary(signal:AbortSignal) {
  const read=adapter(stashTransport(signal))
  await read('Version',{})
  const response=await read('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
  const {instanceId}=registrySchema.parse(response.runPluginOperation)
  function records(source:CharacterSource) {
    const doc=sceneDocument(source)
    if(!doc) return []
    if(!instanceId || doc.instanceId!==instanceId) throw Error('Scene belongs to a different instance.')
    return identities(doc,title(source),source.performers)
  }
  return {
    records,
    async scan(progress:(loaded:number,total:number)=>void) {
      const rows:Identity[]=[], skipped:string[]=[]
      const seen=new Set<string>()
      let total:number|undefined
      for(let page=1; ;page++) {
        const {findScenes:{count,scenes}}=await read('CharacterPage',{
          filter:{sort:'id',direction:'ASC',page,per_page:40}
        })
        total??=count
        if(count!==total || scenes.length!==Math.min(40,total-seen.size))
          throw Error('Scene list changed')
        for(const source of scenes) {
          if(seen.has(source.id)) throw Error('Repeated scene')
          seen.add(source.id)
          try {rows.push(...records(source))} catch {skipped.push(source.id)}
        }
        progress(seen.size,total)
        if(seen.size===total) return {rows,skipped}
      }
    }
  }
}
