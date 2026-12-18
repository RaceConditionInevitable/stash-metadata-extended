// @vitest-environment node
import {test,expect} from 'vitest'
import {assets,digest} from '../../src/adapters/stash/artwork'
import {indexLibrary,newExtension,plan,type Tag} from '../../src/core/taxonomy'

const instance=crypto.randomUUID()
const tag:Tag={id:'42',name:'Test',parents:[],stamp:'1',description:null,nativeImage:true,
  extension:newExtension(instance,'42')}
const library={categories:[],tags:[tag]}
const paths=new Set(['pop.svg'])
test('mapping and unmapping leave artwork independent of the catalog path',()=>{
  const mapped={...tag,extension:{...tag.extension!,catalogKey:'pop.svg'}}
  const saved=plan(library,{type:'tags',values:[mapped]},instance,paths)
  expect(saved.tags[0]).toMatchObject({nativeImage:true,extension:{artwork:null,catalogKey:'pop.svg'}})
  const updated=saved.tags[0]
  const cleared=plan(saved,{type:'tags',values:[{...updated,extension:{...updated.extension!,catalogKey:null}}]},instance,paths)
  expect(cleared.tags[0].nativeImage).toBe(true)
})
test('content keys are restricted to SHA-256 and cannot become mappings',()=>{
  const key='png:'+'a'.repeat(64)
  const withArt={...tag,extension:{...tag.extension!,artwork:key}}
  const check=(value:Tag)=>indexLibrary({...library,tags:[value]},instance,paths)
  expect(()=>check(withArt)).not.toThrow()
  expect(()=>check({...tag,extension:{...tag.extension!,artwork:key+'/other'}})).toThrow('artwork')
  expect(()=>check({...tag,extension:{...tag.extension!,catalogKey:key}})).toThrow('catalog')
})
test('a mismatched image from the helper fails checksum verification',async()=>{
  const key=await digest(new Uint8Array([1,2,3]).buffer)
  const service=assets(async()=>({status:200,body:{data:{runPluginOperation:{data:'BAUG'}}}}))
  await expect(service.get(key)).rejects.toThrow('checksum')
})
