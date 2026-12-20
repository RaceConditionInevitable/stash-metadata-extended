import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {factView,newFact,participants,relationshipKeys} from '../../src/core/facts'
import {signature} from '../../src/core/model'
import {validateDomain} from '../../src/core/validate'
import type {SceneDetail} from '../../src/adapters/stash/probe'
import Facts from '../../src/ui/scenes/Facts.svelte'

afterEach(()=>{cleanup();vi.unstubAllGlobals()})

test('signature defaults bind the scene, preserve role IDs and distinguish identical labels',()=>{
  const base=sample()
  const doc=twoWearers(base)
  const def=base.context.definitions.definitions[0]
  def.revision=7
  const scene=newFact('event',def,def.signatures[1],doc.sceneId)
  expect(scene.slots.subject).toEqual([{type:'scene',id:'s'}])
  expect(scene.definitionRevision).toBe(7)
  doc.characters[0].label=doc.characters[1].label
  const {label}=participants(doc,[])
  const views=doc.assignments.map(f=>factView(f,[def],label))
  expect(views[0].lines[0].text).not.toEqual(views[1].lines[0].text)
  expect(views[1].lines[0].subject.id).toBe('lookB')
})

test('one-to-many inverse text and exclusions follow the selected signature',()=>{
  const base=sample()
  const doc=twoWearers(base)
  const def=base.context.definitions.definitions[0]
  const sig=signature.parse({id:'group',repeatable:true,slots:[
    {id:'leader',label:'Leader',min:1,max:1,allowedTypes:['character'],exclusiveGroup:'lead'},
    {id:'team',label:'Team',min:1,max:null,allowedTypes:['character']}
  ],perspectiveTemplates:{team:'Follows {leader}'}})
  def.signatures.push(sig)
  const event=newFact('one',def,sig,doc.sceneId)
  event.slots.leader.push({type:'character',id:'A'})
  event.slots.team.push({type:'character',id:'B'})
  doc.assignments.push(event)
  expect(validateDomain(doc,base.context).ok).toBe(true)
  expect(factView(event,[def],participants(doc,[]).label).lines[1].text).toContain('Follows A')
  doc.assignments.push({...event,id:'two'})
  const result=validateDomain(doc,base.context)
  expect(!result.ok && result.issues.map(i=>i.code)).toContain('exclusive')
})

test('missing assignment and denied reads provide feedback without a write',async()=>{
  const row:SceneDetail={id:'s',title:'Test',date:null,director:'',code:'',details:'',rating100:null,
    organized:false,urls:[],tags:[],performers:[],paths:{},updated_at:'a',
    files:[{id:'f',basename:'test',duration:3,width:320,height:180}],custom_fields:{}}
  const fetch=vi.fn(async()=>new Response(null,{status:403}))
  vi.stubGlobal('fetch',fetch)
  const view=render(Facts,{row,focusId:'missing'})
  expect(view.getByText(/Assignment not found/)).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
  await view.rerender({row:{...row,custom_fields:{'smx.scene.v1':JSON.stringify(twoWearers(sample()))}}})
  expect(await view.findByText(/Permission denied/)).toBeTruthy()
  await fireEvent.click(view.getByRole('button',{name:'Retry'}))
  expect(await view.findByText(/Permission denied/)).toBeTruthy()
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('catalog updates do not redirect native relationships or verified legacy facts',()=>{
  const doc=twoWearers(sample())
  const path=doc.assignments[0].tagKey
  const fresh=relationshipKeys(null)
  expect(fresh('2',null)).toBe('native:2')
  expect(fresh('2',path)).toBe('native:2')
  expect(relationshipKeys(doc)('2',path)).toBe(path)
  doc.lastProjection={tagIds:['2'],performerIds:[],owners:[
    {kind:'tag',nativeId:'2',source:'context',localId:doc.assignments[0].id}
  ]}
  const legacy=relationshipKeys(doc)
  expect(legacy('2',null)).toBe(path)
  expect(legacy('3',path)).toBe('native:3')
})
