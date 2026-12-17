// @vitest-environment node
import {expect,test} from 'vitest'
import { indexLibrary,newExtension,plan,type Category,type Library,type Tag } from '../../src/core/taxonomy'
import seed from '../../catalog/tag-definitions.seed.json'

const instance='997ed08a-74f9-41e6-a69d-5e8a6c8c20dc'
const paths=new Set(seed.definitions.map(d=>d.key))
function category(id:string,primary:string|null=null,kind:Category['kind']='branch',secondary:string[]=[]):Category {
  return {id,label:id,primary,kind,secondary,description:'',artwork:null,order:0}
}
function tag(id:string,primary:string|null,secondary:string[]=[]):Tag {
  return {id,name:id,description:null,parents:['genre'],stamp:'v1',
    extension:{...newExtension(instance,id),primary,secondary}}
}
function sample():Library {
  return {categories:[category('root'),category('second'),category('child','root','branch',['second']),
    category('leaf','child','leaf',['root']),category('other','root','leaf'),category('empty',null,'leaf')],
    tags:[tag('1','leaf',['other']),tag('2',null)]}
}
const index=(data:Library)=>indexLibrary(data,instance,paths)
test('DAG counts each tag once across every path and preserves the primary trail',()=>{
  const graph=index(sample())
  expect(graph.trail('leaf').map(c=>c.id)).toEqual(['root','child','leaf'])
  for(const key of ['root','second','child','leaf','other']) expect([...graph.members.get(key)!]).toEqual(['1'])
  expect(graph.members.get('empty')!.size).toBe(0)
})
test('deep chains do not use the call stack',()=>{
  const categories=Array.from({length:12000},(_,i)=>category(String(i),i?String(i-1):null))
  expect(index({categories,tags:[]}).trail('11999')).toHaveLength(12000)
})
const bad:[string,(data:Library)=>void][]=[
  ['secondary cycle',d=>{d.categories[0].primary='child'}],
  ['missing parent',d=>{d.categories[0].primary='gone'}],
  ['duplicate parent',d=>{d.categories[2].secondary=['root']}],
  ['mixed children',d=>{d.categories[2].kind='leaf'}],
  ['tag on branch',d=>{d.tags[0].extension!.primary='child'}],
  ['shallow primary',d=>{d.tags[0].extension!.primary='empty'}],
  ['shallow secondary',d=>{d.tags[0].extension!.secondary=['empty']}],
  ['duplicate membership',d=>{d.tags[0].extension!.secondary=['leaf']}],
  ['secondary only',d=>{d.tags[0].extension!.primary=null}],
  ['wrong instance',d=>{d.tags[0].extension!.instanceId=crypto.randomUUID()}],
  ['unknown artwork',d=>{d.categories[0].artwork='../secret.svg'}],
  ['invalid bounds',d=>{d.tags[0].extension!.signatures[0].slots[0].min=2}],
  ['invalid role',d=>{d.tags[0].extension!.signatures[0].slots[0].id='__proto__'}],
  ['duplicate mapping',d=>{for(const t of d.tags)t.extension!.catalogKey=seed.definitions[0].key}]
]
test.each(bad)('refuses %s',(_,edit)=>{
  const data=sample()
  edit(data)
  expect(()=>index(data)).toThrow()
})
test.each([true,false])('leaf delete or conversion needs an explicit target, remove=%s',remove=>{
  const data=sample()
  const edit={type:'category' as const,value:{...data.categories[3],kind:'branch' as const},remove,relocate:null}
  expect(()=>plan(data,edit,instance,paths)).toThrow(/relocation/)
  const preview=plan(data,{...edit,relocate:'other'},instance,paths)
  expect(preview.writes[0].after.extension).toMatchObject({primary:'other',secondary:[],revision:2})
  expect(preview.tags[0].parents).toEqual(['genre'])
  expect(data).toEqual(sample())
})
test('branch conversion moves parent links and validates the whole graph',()=>{
  const data=sample()
  const result=plan(data,{type:'category',value:{...data.categories[2],kind:'leaf'},
    remove:false,relocate:'second'},instance,paths)
  expect(index(result).byId.get('leaf')?.primary).toBe('second')
})
test('definition changes are flagged, stale revisions blocked',()=>{
  const data=sample()
  const changed=structuredClone(data.tags[0])
  changed.extension!.signatures[0].slots[0].allowedTypes=['appearance']
  const edit={type:'tags' as const,values:[changed]}
  const preview=plan(data,edit,instance,paths)
  expect(preview.migrations).toEqual(['1'])
  expect(preview.tags[0].extension!.definitionRevision).toBe(2)
  changed.extension!.definitionRevision++
  expect(()=>plan(data,edit,instance,paths)).toThrow(/Stale/)
})
test('catalog identity uses exact original paths, including both Pop and Rap pairs',()=>{
  expect(paths.size).toBe(177)
  for(const name of ['Pop','Rap']) {
    const data=sample()
    const keys=seed.definitions.filter(d=>d.displayName===name).map(d=>d.key)
    expect(keys).toHaveLength(2)
    for(const t of data.tags)t.name=name
    expect(index(data).mappings.size).toBe(0)
    data.tags.forEach((t,i)=>t.extension!.catalogKey=keys[i])
    expect([...index(data).mappings.keys()]).toEqual(keys)
  }
})
