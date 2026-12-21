import {afterEach,expect,test,vi} from 'vitest'
import {queries} from '../../src/adapters/stash/generated'
import {exactPage,savedSearches} from '../../src/adapters/stash/search'
import {blank} from '../../src/core/search'

afterEach(()=>vi.unstubAllGlobals())

const instanceId=crypto.randomUUID()
const criteria={page:2,limit:5,search:'',sort:'Oldest ID',tags:[],performers:[]}
const query={...blank(),terms:[{kind:'gender' as const,value:'female'}]}
const ok=(data:unknown)=>Response.json({data})
function mock() {
  const calls:number[]=[]
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{
    const {query,variables}=JSON.parse(init.body)
    if(query===queries.Version) return ok({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(query===queries.Operation) return ok({runPluginOperation: variables.args.mode==='taxonomy.read'?
      {version:1,instanceId,revision:1,categories:[],pending:null}:variables.args.mode==='songs.read'?{schema_version:1,revision:0,songs:[],recordings:[]}:{version:2,revision:0,items:[]}})
    if(query===queries.TaxonomyTags) return ok({findTags:{count:0,tags:[]}})
    expect(query).toBe(queries.SearchPage)
    expect(variables.criteria).toEqual({})
    const {page,per_page}=variables.filter
    expect(per_page).toBe(40)
    calls.push(page)
    const scenes=Array.from({length:Math.min(40,83-(page-1)*40)},(_,i)=>{
      const n=(page-1)*40+i+1,id=String(n)
      const doc={schema_version:1,instanceId,revision:1,sceneId:id,fileId:id,
        characters:[{id,label:id,identityStatus:'unknown',gender:n%8?'male':'female'}],
        appearances:[{id,label:id,characterId:id}],assignments:[],reviewStates:[],songUsages:[],externalNativeTagKeys:[]}
      return {id,paths:{},files:[{id,duration:1,width:1,height:1,basename:id}],tags:[],performers:[],
        custom_fields:{'smx.scene.v1':n===2?'broken':JSON.stringify(doc)}}
    })
    return ok({findScenes:{count:83,scenes}})
  }))
  return calls
}

test('match window crosses candidate boundaries with no projection and one invalid record',async()=>{
  const calls=mock()
  const controller=new AbortController()
  const page=await exactPage(criteria,query,new Set(),controller.signal,()=>{})
  expect(calls).toEqual([1,2,3])
  expect(page).toMatchObject({count:10,incomplete:1})
  expect(page.scenes.map(s=>s.id)).toEqual(['48','56','64','72','80'])
})

test('aborted searches stop at a batch boundary, future registry versions stay read-only',async()=>{
  const calls=mock()
  const controller=new AbortController()
  await expect(exactPage(criteria,query,new Set(),controller.signal,()=>controller.abort())).rejects.toThrow()
  expect(calls).toEqual([1])
  await expect(savedSearches()).rejects.toThrow()
})
