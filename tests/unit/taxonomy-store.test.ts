// @vitest-environment node
import { expect,test } from 'vitest'
import { queries } from '../../src/adapters/stash/generated'
import { taxonomyRepository } from '../../src/adapters/stash/taxonomy'
import { newExtension,plan,type Registry } from '../../src/core/taxonomy'

function store(count=2) {
  const instanceId=crypto.randomUUID()
  let registry:Registry={version:1,instanceId,revision:1,categories:[],pending:null}
  const native=Array.from({length:count},(_,i)=>({id:String(i),name:'Tag '+i,parents:[{id:'p'}],
    updated_at:'v1',description:null,custom_fields:{other:'keep'} as Record<string,unknown>}))
  let fail=''
  const writes:string[]=[]
  const pages:number[]=[]
  const paths=new Set(['pop.svg','rap.svg'])
  const repo=taxonomyRepository(async ({query,variables})=>{
    const ok=(data:unknown)=>({status:200,body:{data}})
    if(query===queries.Version)return ok({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(query===queries.Operation){
      const args=variables.args as {mode:string,document?:string}
      if(args.mode==='rules.read')return ok({runPluginOperation:{builtin:true}})
      if(args.document) registry=JSON.parse(args.document)
      const serialized=JSON.stringify(registry,(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)?
        Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))):value)
      return ok({runPluginOperation:JSON.parse(serialized)})
    }
    if(query===queries.TaxonomyTags) {
      const page=Number(variables.page)
      pages.push(page)
      const rows=variables.ids?native.filter(row=>(variables.ids as string[]).includes(row.id)):native
      return ok({findTags:{count:rows.length,tags:rows.slice((page-1)*100,page*100)}})
    }
    if(query===queries.SearchPage)return ok({findScenes:{count:0,scenes:[]}})
    if(query===queries.TagCreate){
      const input=variables.input as {name:string}
      const id=String(native.length)
      native.push({id,name:input.name,parents:[],updated_at:'v1',description:null,custom_fields:{}})
      return ok({tagCreate:{id}})
    }
    if(query!==queries.TagWrite)throw Error('Unexpected request')
    const input=variables.input as {id:string,custom_fields:{partial:Record<string,string>}}
    expect(Object.keys(input).sort()).toEqual(['custom_fields','id'])
    expect(Object.keys(input.custom_fields.partial)).toEqual(['smx.tag.v1'])
    writes.push(input.id)
    if(input.id===fail) throw Error('interrupted')
    const row=native[Number(input.id)]
    Object.assign(row.custom_fields,input.custom_fields.partial)
    row.updated_at='v2'
    return ok({tagUpdate:row})
  },paths)
  async function prepare(){
    const base=await repo.read()
    const values=base.tags.map(t=>({...t,extension:newExtension(instanceId,t.id)}))
    const preview=plan(base,{type:'tags',values},instanceId,paths)
    return ()=>repo.save(base,preview,instanceId)
  }
  return {repo,prepare,native,pages,writes,interrupt:(id:string)=>fail=id}
}

test('reads bounded pages without writes and rejects corrupt extensions',async()=>{
  const s=store(201)
  expect((await s.repo.read()).tags).toHaveLength(201)
  expect(s.pages).toEqual([1,2,3])
  s.native[0].custom_fields['smx.tag.v1']='{"version":2}'
  await expect(s.repo.read()).rejects.toThrow('Cannot safely read')
  expect(s.writes).toEqual([])
})

test('stale base blocks the first native write',async()=>{
  const s=store()
  const save=await s.prepare()
  s.native[0].name='Changed'
  await expect(save()).rejects.toThrow('Stale')
  expect(s.writes).toEqual([])
})

test('an interrupted batch requires review and skips verified updates on resume',async()=>{
  const s=store()
  s.interrupt('1')
  await expect((await s.prepare())()).rejects.toThrow('interrupted')
  const after=await s.repo.read()
  expect(after.registry.pending?.writes).toHaveLength(2)
  expect(s.writes).toEqual(['0','1'])
  s.interrupt('')
  const saved=await s.repo.recover(after,'resume')
  expect(saved.registry.pending).toBeNull()
  expect(s.writes).toEqual(['0','1','1'])
  expect(s.native.every(row=>row.custom_fields.other==='keep')).toBe(true)
})

test('external drift prevents replay and explicit close preserves partial results',async()=>{
  const s=store()
  s.interrupt('1')
  await expect((await s.prepare())()).rejects.toThrow()
  s.native[1].name='Outside edit'
  const base=await s.repo.read()
  await expect(s.repo.recover(base,'resume')).rejects.toThrow('Conflict')
  const kept=await s.repo.recover(base,'abandon')
  expect(kept.tags[0].extension?.revision).toBe(1)
  expect(kept.tags[1].name).toBe('Outside edit')
  expect(kept.registry.pending).toBeNull()
})

test('interrupted creation resumes against the allocated ID without creating a duplicate',async()=>{
  const s=store()
  const base=await s.repo.read()
  const instance=base.registry.instanceId!
  const value={id:'draft',name:'New tag',stamp:'new',parents:[],description:null,
    extension:newExtension(instance,'draft')}
  const proposal=plan(base,{type:'create',value},instance,new Set())
  expect(s.native).toHaveLength(2)
  s.interrupt('2')
  await expect(s.repo.save(base,proposal,instance)).rejects.toThrow('interrupted')
  const pending=await s.repo.read()
  expect(pending.registry.pending?.writes[0].after.extension?.tagId).toBe('2')
  s.interrupt('')
  const saved=await s.repo.recover(pending,'resume')
  expect(saved.tags).toHaveLength(3)
  expect(saved.tags[2].extension?.tagId).toBe('2')
  expect(()=>plan(saved,{type:'create',value},instance,new Set())).toThrow('already exists')
})

test('a mapping swap can resume after the first native write temporarily duplicates a path',async()=>{
  const s=store()
  const base=await s.repo.read()
  const instance=base.registry.instanceId!
  const paths=new Set(['pop.svg','rap.svg'])
  const values=base.tags.map((t,i)=>({...t,extension:{...newExtension(instance,t.id),catalogKey:i?'pop.svg':'rap.svg'}}))
  const first=await s.repo.save(base,plan(base,{type:'tags',values},instance,paths),instance)
  const swapped=first.tags.map((t,i)=>({...t,extension:{...t.extension!,catalogKey:i?'rap.svg':'pop.svg'}}))
  s.interrupt('1')
  await expect(s.repo.save(first,plan(first,{type:'tags',values:swapped},instance,paths),instance)).rejects.toThrow('interrupted')
  const pending=await s.repo.read()
  await expect(s.repo.recover(pending,'abandon')).rejects.toThrow('already mapped')
  s.interrupt('')
  const saved=await s.repo.recover(pending,'resume')
  expect(saved.tags.map(t=>t.extension?.catalogKey)).toEqual(['pop.svg','rap.svg'])
})

test('named perspective maps survive helper key reordering without touching assignment revisions',async()=>{
  const s=store()
  const base=await (await s.prepare())()
  const tag=structuredClone(base.tags[0])
  const signature=tag.extension!.signatures[0]
  signature.slots.push({...signature.slots[0],id:'earlier',label:'Earlier',min:0})
  const instance=base.registry.instanceId!
  const seeded=await s.repo.save(base,plan(base,{type:'tags',values:[tag]},instance,new Set()),instance)
  const wording=structuredClone(seeded.tags[0])
  wording.extension!.signatures[0].roleDescriptions={target:'{smx:subject} is tagged',earlier:'{smx:subject} was present'}
  const saved=await s.repo.save(seeded,plan(seeded,{type:'tags',values:[wording]},instance,new Set()),instance)
  expect(saved.tags[0].extension).toMatchObject({revision:3,definitionRevision:1})
  expect(saved.tags[0].extension!.signatures[0].roleDescriptions).toEqual(wording.extension!.signatures[0].roleDescriptions)
})
