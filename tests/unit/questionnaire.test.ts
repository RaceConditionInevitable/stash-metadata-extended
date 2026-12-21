import {signature} from '../../src/core/model'
import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {openScene,planSave} from '../../src/core/sync'
import {answer,progress,questionnaire,syncSelections,toggleOption} from '../../src/core/questionnaire'
import {changes,answerLabel} from '../../src/core/sceneEdit'
import {cache,recover,forget} from '../../src/adapters/stash/draft'
import type {EditSession} from '../../src/adapters/stash/sceneEdit'
import Guidance from '../../src/ui/scenes/Guidance.svelte'
import {resolveRoute,sceneKey,workflow} from '../../src/plugin/routes'

const metadata={title:'Test',date:null,director:'',code:'',rating100:null,organized:false,urls:[],details:''}
afterEach(()=>{cleanup();vi.unstubAllGlobals();forget('s')})

test('distinct contexts share canonical answers through profile and membership changes',()=>{
  const base=sample(),doc=twoWearers(base)
  base.context.definitions.definitions[0].secondaryCategoryIds=['other','another']
  doc.appearances.push({...doc.appearances[0],id:'third'})
  const read=()=>questionnaire(doc,base.context,'detailed')
  const looks=read().visible.filter(s=>s.id==='appearance')
  expect(looks).toHaveLength(3)
  expect(looks.map(s=>s.options.length)).toEqual([1,1,1])
  answer(doc,looks[2],'reviewed-unknown')
  answer(doc,looks[2],'not-applicable')
  expect(doc.reviewStates).toHaveLength(1)
  expect(read().progress).toMatchObject({reviewed:1,total:8})
  const quick=questionnaire(doc,base.context,'quick')
  expect(answerLabel(quick.visible.find(s=>s.key===looks[2].key)?.answer)).toBe('N/A')
  expect(quick.progress).toEqual({reviewed:1,total:5,percent:20})
})

test('empty roster hides pair questions only after review, retaining answers and a visible diff',()=>{
  const base=sample(),doc=openScene(base)
  const read=()=>questionnaire(doc,base.context,'detailed')
  const rel=read().visible.find(s=>s.id==='relationships')!
  answer(doc,rel,'reviewed-unknown')
  answer(doc,read().visible[0],'none')
  expect(read().visible.map(s=>s.id)).toEqual(['roster','scene'])
  expect(read().progress).toEqual({reviewed:1,total:2,percent:50})
  expect(progress([]).percent).toBeNull()
  expect(changes(openScene(base),doc,metadata,metadata).map(c=>c.after)).toEqual(['Reviewed unknown','Explicit none'])
  answer(doc,read().visible[0],'unreviewed')
  expect(answerLabel(read().visible[1].answer)).toBe('Reviewed unknown')
})

test('guided and free-form edits give the same validation, review and M3 projection',()=>{
  const base=sample(),guided=twoWearers(base),free=twoWearers(base)
  const [fact]=guided.assignments.splice(0,1)
  const read=(doc:typeof guided)=>questionnaire(doc,base.context,'quick')
  const first=read(guided).visible[1]
  toggleOption(guided,first,first.options[0],fact.id)
  free.assignments.reverse()
  answer(free,read(free).visible[1],'answered')
  expect(read(guided)).toEqual(read(free))
  expect(changes(openScene(base),guided,metadata,metadata)).toEqual(changes(openScene(base),free,metadata,metadata))
  expect(planSave(base,base,guided)).toEqual(planSave(base,base,free))
  expect(planSave(base,base,guided).status).toBe('ready')
  answer(guided,first,'none')
  expect(read(guided).visible[1].answer).toMatchObject({excludedTagKeys:[...new Set(first.options.map(o=>o.definition.key))]})
  expect(read(guided).conflicts).toHaveLength(1)
  expect(guided.assignments).toHaveLength(2)
})

test('recovery checks baseline, revision and file, rejects invalid URLs and clears on discard',()=>{
  const base=sample(),draft=openScene(base)
  const data={base:'a',draft,metadata,people:[],uploads:[],tagEdits:{add:[],remove:[]},
    profile:'quick' as const,cursor:'question',restore:[]}
  const session={draft,baseline:'a'} as EditSession
  cache(data)
  expect(recover(session)).toMatchObject(data)
  expect(()=>recover({...session,baseline:'b'})).toThrow()
  expect(()=>recover({...session,draft:{...draft,fileId:'different'}})).toThrow()
  expect(()=>cache({...data,metadata:{...metadata,urls:['https://user:secret@example.invalid']}})).toThrow()
  expect(recover(session)?.metadata.urls).toEqual([])
  forget(draft.sceneId)
  expect(recover(session)).toBeUndefined()
})

test('route identity keeps the same player and rejects malformed details',()=>{
  expect(resolveRoute('#guided-tagger/7').id).toBe('guided-tagger')
  expect(sceneKey('#guided-tagger/7')).toBe(sceneKey('#scenes/7/review'))
  expect(workflow('#scenes/7/edit')?.mode).toBe('edit')
  expect(workflow('#guided-tagger/7/8')).toBeUndefined()
})

test('skip and back do not answer a prompt, explicit review and finish stay separate',async()=>{
  const base=sample(),draft=openScene(base)
  const session={draft,mappings:base.mappings,artwork:new Map<string,{id:string,key:string|null}>()} as EditSession
  const plan=questionnaire(draft,base.context,'quick')
  let reviews=0
  vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} })
  const ui=render(Guidance,{session,plan,cursor:'',profile:'quick',guided:true,review:()=>reviews++})
  await fireEvent.click(ui.getByText('Skip'))
  await fireEvent.click(ui.getByRole('button',{name:'Back'}))
  expect(draft.reviewStates).toHaveLength(0)
  await fireEvent.click(ui.getByText('Explicit none'))
  expect(answerLabel(draft.reviewStates[0])).toBe('Explicit none')
  await fireEvent.click(ui.getByText('Next'))
  expect(reviews).toBe(0)
  await fireEvent.click(ui.getByText('Finish and review'))
  expect(reviews).toBe(1)
})

test('moving an assignment in free-form transfers the review without implying absence',()=>{
  const base=sample(),doc=twoWearers(base)
  doc.assignments.pop()
  const read=()=>questionnaire(doc,base.context,'detailed')
  const [a,b]=read().visible.filter(s=>s.id==='appearance')
  answer(doc,a,'answered')
  const before=structuredClone(doc.assignments)
  doc.assignments[0].slots.subject=[b.entity]
  syncSelections(doc,read().complete,before)
  expect(doc.reviewStates).toEqual([{entity:b.entity,questionId:'appearance',
    status:'answered',explicitNone:false,excludedTagKeys:[]}])
})

test('changing profiles cannot bypass conflicting explicit negatives',()=>{
  const base=sample(),doc=twoWearers(base)
  const def=base.context.definitions.definitions[0]
  def.signatures.push(signature.parse({id:'group',slots:[
    {id:'team',label:'Team',allowedTypes:['character'],min:2,max:null}
  ]}))
  doc.assignments.push({...doc.assignments[0],id:'pair',signatureId:'group',
    slots:{team:doc.characters.map(c=>({id:c.id,type:'character'}))}})
  const read=(profile:'quick'|'detailed')=>questionnaire(doc,base.context,profile)
  answer(doc,read('detailed').visible.find(s=>s.id==='relationships')!,'none')
  expect(read('quick').conflicts).toEqual(read('detailed').conflicts)
  expect(read('quick').conflicts).toHaveLength(1)
})

test('migration requires an explicit decision and retains answers outside the selected profile',()=>{
  const base=sample(),draft=openScene(base)
  const rel=questionnaire(draft,base.context,'detailed').visible.find(s=>s.id==='relationships')!
  answer(draft,rel,'reviewed-unknown')
  const session={draft,baseline:'a'} as EditSession
  cache({base:'a',draft,metadata,people:[],restore:[],uploads:[],tagEdits:{add:[],remove:[]},
    profile:'quick',cursor:'old'})
  const key=Object.keys(sessionStorage).find(key=>key.startsWith('smx.recovery.'))!
  const copy=JSON.parse(sessionStorage.getItem(key)!)
  sessionStorage.setItem(key,JSON.stringify({...copy,revision:0}))
  expect(()=>recover(session)).toThrow()
  const migrated=recover(session,true)!
  expect(migrated.cursor).toBe('')
  expect(migrated.draft.reviewStates).toEqual(draft.reviewStates)
  expect(JSON.parse(sessionStorage.getItem(key)!).revision).toBe(0)
})
