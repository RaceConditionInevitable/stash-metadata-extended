import {expect,test,vi,afterEach} from 'vitest'
import {render,cleanup,fireEvent} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {changes,metadataSchema,removal} from '../../src/core/sceneEdit'
import {linkPerformer} from '../../src/core/model'
import {sceneDocument,portrait} from '../../src/adapters/stash/sceneEdit'
import {openScene,planSave} from '../../src/core/sync'
import {adapter,type SceneDetail} from '../../src/adapters/stash/probe'
import {synchronizer} from '../../src/adapters/stash/sync'
import {queries} from '../../src/adapters/stash/generated'
import References from '../../src/ui/scenes/References.svelte'

const native={title:'Old',date:null,director:'',code:'',rating100:null,organized:false,details:''}
afterEach(cleanup)

test('identification keeps both local identities, assignments, intervals, reviews and frame references',()=>{
  const base=sample()
  const draft=twoWearers(base)
  const look=draft.appearances[1]
  look.references=[{assetId:'example',timestamp:1}]
  look.intervals=[{start:0,end:2}]
  draft.reviewStates.push({entity:{type:'appearance',id:look.id},questionId:'q',status:'reviewed-unknown'})
  const before=structuredClone(draft)
  draft.characters[1]=linkPerformer(draft.characters[1],base.context.performerIds[0])
  const plan=planSave(base,base,draft)
  expect(plan.next?.characters.map(c=>c.id)).toEqual(['A','B'])
  expect(plan.performers?.add).toEqual(['b'])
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
