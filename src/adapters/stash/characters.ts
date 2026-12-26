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
  function document(source:CharacterSource) {
    const doc=sceneDocument(source)
    if(doc&&(!instanceId || doc.instanceId!==instanceId)) throw Error('Scene belongs to a different instance.')
    return doc
  }
  function records(source:CharacterSource) {
    const doc=document(source)
    return doc?identities(doc,title(source),source.performers):[]
  }
  return {
    records,
    async scan(progress:(loaded:number,total:number)=>void) {
      const rows:Identity[]=[], skipped:string[]=[]
      const nativeScenes=new Map<string,{id:string,title:string}[]>()
      const performerFacts=new Map<string,{id:string,title:string,count:number}[]>()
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
          for(const person of source.performers) {
            const list=nativeScenes.get(person.id)??[]
            list.push({id:source.id,title:title(source)})
            nativeScenes.set(person.id,list)
          }
          try {
            const doc=document(source)
            if(!doc)continue
            rows.push(...identities(doc,title(source),source.performers))
            const counts=new Map<string,number>()
            for(const fact of doc.assignments) {
              if(fact.status!=='confirmed')continue
              const ids=new Set(Object.values(fact.slots).flat().filter(ref=>ref.type==='performer').map(ref=>ref.id))
              for(const id of ids)counts.set(id,(counts.get(id)??0)+1)
            }
            for(const [id,count] of counts) {
              const list=performerFacts.get(id)??[]
              list.push({id:source.id,title:title(source),count})
              performerFacts.set(id,list)
            }
          } catch {skipped.push(source.id)}
        }
        progress(seen.size,total)
        if(seen.size===total) return {rows,skipped,nativeScenes,performerFacts}
      }
    }
  }
}
