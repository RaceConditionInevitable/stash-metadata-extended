import {adapter,type Request,type Wire} from './probe'
import {z} from 'zod'
import type {Tag} from '../../core/taxonomy'

export type Upload={key:string,data:string}
export const png='data:image/png;base64,'
export async function digest(bytes:ArrayBuffer) {
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return 'png:'+Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')
}
export function nativeImage(tag:Tag) {
  if(!tag.nativeImage || !/^\d+$/.test(tag.id)) return
  const url=new URL('../../../tag/'+tag.id+'/image',location.href)
  url.searchParams.set('t',tag.stamp)
  url.searchParams.set('revision',String(tag.extension?.revision??0))
  return url.href
}
export function assets(send:(request:Request)=>Promise<Wire>) {
  const api=adapter(send)
  async function get(key:string) {
    const result=await api('Operation',{plugin:'smx',args:{mode:'artwork.get',key}})
    const {data}=z.object({data:z.string().max(1500000)}).parse(result.runPluginOperation)
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    if(await digest(bytes.buffer)!==key) throw Error('Artwork checksum mismatch')
    return png+data
  }
  async function put(upload:Upload) {
    const result=await api('Operation',{plugin:'smx',args:{mode:'artwork.put',...upload}})
    z.object({key:z.literal(upload.key)}).parse(result.runPluginOperation)
    if(await get(upload.key)!==png+upload.data) throw Error('Artwork verification failed')
  }
  return {get,put}
}
