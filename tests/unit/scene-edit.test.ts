import {expect,test,vi,afterEach} from 'vitest'
import {render,cleanup,fireEvent} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {allowsScene,changes,metadataSchema,removal,removableTag} from '../../src/core/sceneEdit'
import {signature,linkPerformer} from '../../src/core/model'
import {safeSceneUrl,sceneDocument,portrait} from '../../src/adapters/stash/sceneEdit'
import {openScene,planSave} from '../../src/core/sync'
import {adapter,type SceneDetail} from '../../src/adapters/stash/probe'
import {synchronizer} from '../../src/adapters/stash/sync'
import {queries} from '../../src/adapters/stash/generated'
import References from '../../src/ui/scenes/References.svelte'

const native={title:'Old',date:null,director:'',code:'',rating100:null,organized:false,urls:[],details:''}
afterEach(cleanup)

test('identification keeps both local identities, assignments, intervals, reviews and frame references',()=>{
  const base=sample()
  const draft=twoWearers(base)
  base.context.performerIds.push('c')
  const look=draft.appearances[1]
  look.references=[{assetId:'example',timestamp:1}]
  look.intervals=[{start:0,end:2}]
  draft.reviewStates.push({entity:{type:'appearance',id:look.id},questionId:'q',status:'reviewed-unknown'})
  const before=structuredClone(draft)
  draft.characters[1]=linkPerformer(draft.characters[1],'c')
  const plan=planSave(base,base,draft)
  expect(plan.next?.characters.map(c=>c.id)).toEqual(['A','B'])
  expect(plan.performers?.add).toEqual(['b','c'])
  for(const key of ['assignments','reviewStates','appearances'] as const) expect(plan.next?.[key]).toEqual(before[key])
  expect(removal(draft,'character','B').blockers).toEqual(['Assignment B','Question q'])
  expect(removal(draft,'appearance','lookB').references).toBe(1)
  expect(changes(before,draft,native,{...native,title:'New'}).map(c=>c.label)).toEqual(['Title','Character · B'])
})

test('unsupported documents, invalid ratings, foreign images and mismatched file IDs fail closed',()=>{
  const row:SceneDetail={...native,id:'s',tags:[],performers:[],paths:{},updated_at:'a',files:[{id:'other',basename:'test',duration:3,width:320,height:180}],custom_fields:{'smx.scene.v1':JSON.stringify(twoWearers(sample()))}}
  expect(()=>sceneDocument(row)).toThrow(/mismatched/)
  expect(()=>metadataSchema.parse({...native,rating100:150})).toThrow()
  expect(portrait({id:'3',name:'A',image_path:'https://example.test/performer/3/image'})).toBeUndefined()
})

test('native-only review changes just edited fields, refuses stale input and verifies the readback',async()=>{
  const base=sample()
  const context={...base.context,performerIds:[]}
  const record={...native,id:'s',updated_at:'a',custom_fields:{sentinel:'keep'},files:[{id:'f',duration:3}],tags:[],performers:[]}
  const writes:unknown[]=[]
  const api=adapter(async req=>{
    const data=req.query===queries.Version?{version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}}:
      req.query===queries.Sync?{findScene:record}:{sceneUpdate:record}
    if(req.query===queries.SceneWrite) {
      writes.push(req.variables.input)
      Object.assign(record,req.variables.input)
    }
    return {status:200,body:{data}}
  })
  const sync=synchronizer(api,async()=>({context,mappings:[]}))
  const snapshot=await sync.read()
  const review=await sync.preview(snapshot,openScene(snapshot),[],{...native,title:'New'})
  record.director='Outside edit'
  expect((await review.save()).status).toBe('review')
  expect(writes).toEqual([])
  const fresh=await sync.read()
  const result=await sync.preview(fresh,openScene(fresh),[],{...fresh.native!,title:'New'})
  expect((await result.save()).status).toBe('verified')
  expect(writes).toEqual([{id:'s',title:'New'}])
})

test('failed frame capture offers a timestamp without changing the owner',async()=>{
  const add=vi.fn()
  const view=render(References,{item:twoWearers(sample()).characters[0],editing:true,uploads:[],add,remove:vi.fn(),working:vi.fn()})
  await fireEvent.click(view.getByText('Capture frame'))
  await view.findByText(/Frame unavailable/)
  expect(add).not.toHaveBeenCalled()
  await fireEvent.input(view.getByLabelText('Timestamp in seconds'),{target:{value:'1.2'}})
  await fireEvent.click(view.getByText('Add timestamp'))
  expect(add).toHaveBeenCalledWith({timestamp:1.2})
})

test('simple scene tags need a valid scene-only choice without required intervals',()=>{
  const slot={id:'target',label:'Target',allowedTypes:['scene','character'],min:1,max:1}
  const role={...slot,id:'other',allowedTypes:['character']}
  const scene=signature.parse({id:'s',slots:[slot]})
  expect(allowsScene([])).toBe(false)
  expect(allowsScene([scene])).toBe(true)
  expect(allowsScene([{...scene,intervalPolicy:'required'}])).toBe(false)
  expect(allowsScene([signature.parse({id:'s',slots:[role]})])).toBe(false)
  expect(allowsScene([signature.parse({id:'s',slots:[slot,role]})])).toBe(false)
  expect(allowsScene([signature.parse({id:'s',slots:[slot,{...role,min:0}]})])).toBe(true)
})

test('native direct tags survive unrelated edits, protect legacy links and require explicit removal',()=>{
  const base=sample()
  const draft=openScene(base)
  const add=planSave(base,base,draft,[{kind:'tag',nativeId:'3',action:'add-direct'}])
  expect(add.tags?.add).toEqual(['3'])
  expect(removableTag(add.next!,'3')).toBe(true)
  expect(removableTag(add.next!,'1')).toBe(false)
  const current={...base,field:JSON.stringify(add.next),tags:['1','3']}
  const scene=openScene(current)
  expect(planSave(current,current,scene).status).toBe('noop')
  const remove=planSave(current,current,scene,[{kind:'tag',nativeId:'3',action:'remove'}])
  expect(remove.tags).toEqual({retain:['1'],add:[],remove:['3']})
  expect(planSave(current,current,scene,[{kind:'tag',nativeId:'1',action:'remove'}]).status).toBe('blocked')
  const lost={...current,tags:['1']}
  expect(planSave(current,lost,scene).status).toBe('blocked')
  expect(planSave(lost,lost,scene).status).toBe('decision')
  expect(planSave(lost,lost,scene,[{kind:'tag',nativeId:'3',action:'restore'}]).tags?.add).toEqual(['3'])
  const accept=planSave(lost,lost,scene,[{kind:'tag',nativeId:'3',action:'accept-removal'}])
  expect(accept.status).toBe('ready')
  expect(accept.next?.lastProjection.tagIds).toEqual(['1'])
})

test('URL edits accept web links, reject credentials, and compare arrays by content',()=>{
  for(const url of ['https://example.invalid/a?x=3','http://example.invalid']) expect(safeSceneUrl(url)).toBe(true)
  for(const url of ['file:///tmp','javascript:alert(1)','https://user:pass@example.invalid','bad url','//example.org'])
    expect(safeSceneUrl(url)).toBe(false)
  const scene=openScene(sample())
  expect(changes(scene,scene,native,{...native,urls:[]})).toEqual([])
})
