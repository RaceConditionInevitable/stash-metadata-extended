import {expect,test} from 'vitest'
import {sceneSchema} from '../../src/core/model'
import {blank,evaluateSearch,expression,missingReference,searchIndex,type Condition,type Expression,type SearchTrace} from '../../src/core/search'
import {newExtension,type Category} from '../../src/core/taxonomy'

const category=(id:string,primary:string|null):Category=>({
  id,primary,kind:primary?'leaf':'branch',label:id,description:'',artwork:null,secondary:[],order:0
})
const index=searchIndex({categories:[category('root',null),category('leaf','root'),category('second','root')],
  tags:['1','2','3'].map(id=>({id,name:id,description:null,parents:[],stamp:'1',
    extension:{...newExtension('88888888-8888-4888-8888-888888888888',id),primary:'leaf',secondary:['second']}}))},'88888888-8888-4888-8888-888888888888',new Set())
const ref=(id:string)=>({id,type:'appearance' as const})
const doc=sceneSchema.parse({
  schema_version:1,revision:1,sceneId:'4',fileId:'4',songUsages:[],externalNativeTagKeys:[],reviewStates:[],
  characters:['a','b'].map(id=>({id,label:id,gender:id==='a'?'Female':'Male',identityStatus:'unknown'})),
  appearances:['a','aa','b'].map(id=>({id,label:id,characterId:id[0]})),
  assignments:[{slots:{wearer:[ref('a')]},intervals:[{start:1,end:3}]},{slots:{wearer:[ref('aa')]}},
    {slots:{winner:[ref('a')],loser:[ref('b')]}}].map((f,i)=>({...f,id:String(i),tagKey:'native:'+(i+1),
      signatureId:'test',origin:'manual',status:'confirmed'}))
})
const glasses={kind:'tag',value:'1'} as const
const female={kind:'gender',value:'female'} as const
const run=(terms:Condition[],options:Partial<Expression>={})=>evaluateSearch(doc,{...blank(),scope:'appearance',terms,...options},index)

test('separate witnesses, owner joins and role direction',()=>{
  const terms=[glasses,{...glasses,value:'2'}]
  expect(run(terms)).toBe(false)
  expect(run(terms,{scope:'character'})).toBe(true)
  expect(run([glasses,{...female,value:'Male'}],{scope:'character'})).toBe(false)
  expect(run([glasses,{...female,value:'Male'}],{scope:'scene'})).toBe(true)
  expect(run([female,{...glasses,value:'3',role:'winner'}])).toBe(true)
  expect(run([female,{...glasses,value:'3',role:'loser'}])).toBe(false)
  expect(run([{...glasses,value:'3',minimum:2}])).toBe(true)
  const repeated=structuredClone(doc)
  repeated.assignments[2].slots.loser=[ref('aa')]
  expect(evaluateSearch(repeated,{...blank(),scope:'appearance',terms:[{...glasses,value:'3',minimum:2}]},index)).toBe(false)
})

test('explicit exclusion, recorded absence and unknown are separate',()=>{
  const without={kind:'without',value:'1'} as const
  expect(run([without])).toBe('unknown')
  expect(run([{...without,kind:'missing'}])).toBe(true)
  expect(run([{...without,kind:'missing'}],{scope:'scene'})).toBe(false)
  const reviewed=structuredClone(doc)
  reviewed.reviewStates.push({questionId:'appearance',entity:ref('b'),status:'answered',explicitNone:false,excludedTagKeys:['native:1']})
  expect(evaluateSearch(reviewed,{...blank(),scope:'appearance',terms:[without]},index)).toBe(true)
  expect(run([without],{quantifier:'none'})).toBe('unknown')
})

test('half-open overlap, OR, all, NOT, empty sets, secondary paths and deleted references',()=>{
  const timed={...glasses,during:{start:3,end:4}}
  expect(run([timed])).toBe(false)
  expect(run([{...timed,during:{start:2,end:4}}])).toBe(true)
  expect(run([{...timed,value:'2'}])).toBe('unknown')
  expect(run([{...timed,value:'2'},glasses],{op:'or'})).toBe(true)
  expect(run([glasses],{quantifier:'every'})).toBe(false)
  expect(run([timed],{quantifier:'none'})).toBe(true)
  expect(evaluateSearch({...doc,characters:[],appearances:[],assignments:[]},{...blank(),scope:'appearance',quantifier:'every',terms:[glasses]},index)).toBe(false)
  expect(evaluateSearch({...doc,appearances:[]},{...blank(),scope:'appearance',quantifier:'every',terms:[glasses]},index)).toBe('unknown')
  expect(index.categories.get('root')?.size).toBe(3)
  expect(run([{kind:'category',value:'second'}])).toBe(true)
  expect(missingReference(index,{kind:'category',value:'gone'})).toBe(true)
  expect(expression.safeParse({...blank(),scope:'appearance',terms:[{...timed,during:{start:5,end:4}}]}).success).toBe(false)
})

test('benchmark exact evaluation on lightweight records',()=>{
  const query:Expression={...blank(),scope:'appearance',terms:[glasses,female]}
  for(const size of [100,1000,5000]){
    const rows=Array.from({length:size},(_,i)=>({...doc,sceneId:String(i+1)}))
    const start=performance.now()
    const matches=rows.filter(row=>evaluateSearch(row,query,index)===true)
    console.log('M9 exact',size,(performance.now()-start).toFixed(2),'ms')
    expect(matches).toHaveLength(size)
  }
})

test('soundtrack searches bind timing and identity to the same usage',()=>{
  const soundtrack={schema_version:1 as const,songs:[{id:'song',title:'Work',artists:[],tags:['native:1']}],
    recordings:[{id:'first',songId:'song',version:'Original'},{id:'second',songId:'song',version:'Remix'}]}
  const scene=sceneSchema.parse({...doc,songUsages:[
    {id:'a',identityStatus:'identified',recordingId:'first',intervals:[{start:0,end:2},{start:5,end:6}]},
    {id:'b',identityStatus:'identified',recordingId:'second',intervals:[{start:1,end:4}]},
    {id:'c',identityStatus:'unknown'}
  ]})
  const query=(terms:Condition[],scope:Expression['scope']='song_usage')=>evaluateSearch(scene,{...blank(),scope,terms},{...index,soundtrack})
  expect(query([{kind:'recording',value:'first'},{kind:'usage-time',during:{start:3,end:4}}])).toBe('unknown')
  expect(query([{kind:'recording',value:'first'},{kind:'usage-time',during:{start:5,end:6}}])).toBe(true)
  expect(query([{kind:'song-tag',value:'1'}])).toBe(true)
  expect(query([{kind:'unknown-song'}])).toBe(true)
  expect(query([{kind:'tag',value:'1'}])).toBe(false)
  expect(query([{kind:'no-soundtrack'}],'scene')).toBe(false)
  const absent=sceneSchema.parse({...doc,songUsages:[],reviewStates:[{questionId:'soundtrack',entity:{type:'scene',id:doc.sceneId},status:'answered',explicitNone:true}]})
  expect(evaluateSearch(absent,{...blank(),scope:'scene',terms:[{kind:'no-soundtrack'}]},index)).toBe(true)
})

 test('trace follows the actual scoped evaluator, including explicit exclusion and none',()=>{
  const terms:Condition[]=[glasses,{...glasses,value:'2'}]
  for(const scope of ['appearance','character','scene'] as const){
    const query={...blank(),scope,terms}
    const trace:SearchTrace={result:'unknown',contexts:[]}
    expect(evaluateSearch(doc,query,index,trace)).toBe(evaluateSearch(doc,query,index))
    expect(trace.result).toBe(scope!=='appearance')
    if(scope==='character')expect(trace.contexts.find(c=>c.result===true)?.conditions.map(c=>c.evidence[0]?.subject.id)).toEqual(['a','aa'])
  }
  const reviewed=structuredClone(doc)
  reviewed.reviewStates.push({questionId:'appearance',entity:ref('b'),status:'answered',explicitNone:false,excludedTagKeys:['native:1']})
  const trace:SearchTrace={result:'unknown',contexts:[]}
  expect(evaluateSearch(reviewed,{...blank(),scope:'appearance',terms:[{kind:'without',value:'1'}]},index,trace)).toBe(true)
  expect(trace.contexts.find(c=>c.result===true)?.conditions[0].evidence[0].reason).toBe('Explicit reviewed exclusion')
  const none:SearchTrace={result:'unknown',contexts:[]}
  expect(evaluateSearch(doc,{...blank(),scope:'appearance',quantifier:'none',terms},index,none)).toBe(true)
  expect(none.contexts.every(c=>c.result===false)).toBe(true)
})

test('new searches default to whole scene',()=>{expect(blank().scope).toBe('scene')})
