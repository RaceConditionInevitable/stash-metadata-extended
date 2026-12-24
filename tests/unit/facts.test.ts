import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {factView,newFact,participants,relationshipKeys} from '../../src/core/facts'
import {signature} from '../../src/core/model'
import {assignmentDescription,descriptionProblems,factKey} from '../../src/core/relationships'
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

test('mixed slots render one canonical assignment with independent current-member perspectives',()=>{
  const base=sample(),doc=twoWearers(base),def=base.context.definitions.definitions[0]
  const slots=[{id:'protectors',label:'Protectors',min:2,max:null,allowedTypes:['character']},
    {id:'protected',label:'Protected',min:1,max:2,allowedTypes:['character']},
    {id:'witness',label:'Witness',min:0,max:1,allowedTypes:['character']}]
  const sig=signature.parse({id:'protects',slots,allowSameEntityAcrossSlots:true,
    descriptionTemplate:'{smx:role:protectors} protect {smx:role:protected}',
    roleDescriptions:{protectors:'{smx:subject} protects {smx:role:protected} together with {smx:peers}',protected:'{smx:subject} is protected by {smx:role:protectors} together with {smx:peers}'}})
  def.signatures.push(sig)
  const fact=newFact('protect',def,sig,doc.sceneId)
  fact.slots.protectors=[{type:'character',id:'A'},{type:'character',id:'B'}]
  fact.slots.protected=[{type:'character',id:'A'},{type:'character',id:'B'}]
  doc.assignments.push(fact)
  expect(validateDomain(doc,base.context).ok).toBe(true)
  expect(signature.parse(JSON.parse(JSON.stringify(sig)))).toEqual(sig)
  const view=factView(fact,[def],r=>r.id)
  expect(view.description).toBe('A and B protect A and B')
  expect(view.lines.find(l=>l.slotId==='protectors'&&l.subject.id==='B')?.text).toBe('B · B protects A and B together with A')
  expect(view.lines.find(l=>l.slotId==='protected'&&l.subject.id==='A')?.text).toBe('A · A is protected by A and B together with B')
  fact.slots.protected.pop()
  expect(factView(fact,[def],r=>r.id).lines.find(l=>l.slotId==='protected')?.text).toBe('A · A and B protect A')
  expect(doc.assignments.filter(f=>f.id==='protect')).toHaveLength(1)
  sig.descriptionTemplate='{smx:subject} invalid default'
  expect(validateDomain(doc,base.context).ok).toBe(false)
})

test.each([
  [1,3],[3,1],[3,2],[3,2,2]
])('role arrays remain independent in a %j sample structure',(...counts)=>{
  const slots=counts.map((count,i)=>({id:'role'+i,label:'Role '+i,allowedTypes:['appearance'],min:1,max:count===1?1:null,ordered:i===0}))
  const sig=signature.parse({id:'mixed',slots:[...slots,{id:'optional',label:'Optional',allowedTypes:['appearance'],min:0,max:1}],
    descriptionTemplate:slots.map(s=>'{smx:role:'+s.id+'}').join(' → '),
    roleDescriptions:Object.fromEntries(slots.map(s=>[s.id,'{smx:subject} with {smx:peers}']))})
  const base=sample(), def=base.context.definitions.definitions[0]
  const fact=newFact('one-assignment',def,sig,base.context.sceneId)
  let participant=1
  for(const [i,count] of counts.entries()) {
    fact.slots['role'+i]=Array.from({length:count},()=>({type:'appearance',id:String(participant++)}))
  }
  const key=factKey(fact,sig)
  for(const [i,count] of counts.entries()){
    const role='role'+i,members=fact.slots[role]
    const active={slotId:role,subject:members.at(-1)!}
    const text=assignmentDescription(fact,sig,'Mixed',ref=>ref.id,active)
    if(count>1) expect(text).toContain(`${active.subject.id} with ${members[0].id}`)
    else expect(text).toBe(assignmentDescription(fact,sig,'Mixed',ref=>ref.id))
  }
  expect(fact.id).toBe('one-assignment')
  expect(factKey(fact,sig)).toBe(key)
  expect(descriptionProblems('{smx:role:invalid}',new Set(['role0']),false)).toHaveLength(1)
  expect(descriptionProblems('{{smx:tag}}',new Set(['role0']),false)).toContain('Malformed placeholder: check the braces.')
})
