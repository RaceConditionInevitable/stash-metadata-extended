import {signature} from '../../src/core/model'
import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {openScene,planSave} from '../../src/core/sync'
import {answer,progress,questionnaire,syncSelections,toggleOption,guidedSequence,builtInConfig} from '../../src/core/questionnaire'
import {changes,answerLabel} from '../../src/core/sceneEdit'
import {cache,recover,forget} from '../../src/adapters/stash/draft'
import type {EditSession} from '../../src/adapters/stash/sceneEdit'
import Guidance from '../../src/ui/scenes/Guidance.svelte'
import {resolveRoute,sceneKey,workflow} from '../../src/plugin/routes'

const metadata={title:'Test',date:null,director:'',code:'',rating100:null,organized:false,urls:[],details:''}
afterEach(()=>{cleanup();vi.unstubAllGlobals();forget('s')})

test('replacement changes only selected references, including nested predicates',()=>{
  const config=structuredClone(builtInConfig)
  config.questions.push({...config.questions.find(q=>q.id==='relationships')!,id:'new-relationship'})
  config.rules.push({id:'watch',context:'scene',priority:0,severity:'soft',
    when:{op:'all',args:[{op:'not',arg:{op:'reviewed',target:'scene',questionId:'relationships'}}]},
    actions:[{type:'require',questionId:'relationships'}]})
  const original=structuredClone(config.questions)
  expect(questionReferences(config,'relationships').rules.map(r=>r.id)).toEqual(['pair-required','watch'])
  replaceQuestionReferences(config,'relationships','new-relationship',new Set(['detailed']),new Set(['watch']))
  expect(config.questions).toEqual(original)
  expect(questionReferences(config,'relationships').rules.map(r=>r.id)).toEqual(['pair-required'])
  expect(questionReferences(config,'new-relationship').profiles.map(p=>p.id)).toEqual(['detailed'])
  expect(config.rules[1].when).toEqual({op:'all',args:[{op:'not',arg:{op:'reviewed',target:'scene',questionId:'new-relationship'}}]})
  expect(config.rules[1].actions).toEqual([{type:'require',questionId:'new-relationship'}])
})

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

test('authored profile order and canonical question identity survive revision changes',async()=>{
  const {builtInConfig,compatibleQuestions}=await import('../../src/core/questionnaire')
  const base=sample(),doc=twoWearers(base)
  const config=structuredClone(builtInConfig)
  config.revision++
  config.profiles.push({id:'custom',label:'Custom',questions:['appearance','roster']})
  compatibleQuestions(builtInConfig,config)
  const initial=questionnaire(doc,base.context,'custom',config)
  expect(initial.visible[0].id).toBe('appearance')
  answer(doc,initial.visible[0],'reviewed-unknown')
  config.profiles[2].questions.reverse()
  const changed=questionnaire(doc,base.context,'custom',config)
  expect(changed.visible[0].id).toBe('roster')
  expect(changed.visible.find(s=>s.key===initial.visible[0].key)?.answer?.status).toBe('reviewed-unknown')
  config.questions[2].context='scene'
  expect(()=>compatibleQuestions(builtInConfig,config)).toThrow(/Existing question/)
})

test('category actions hide choices per entity and archived questions retain answers',async()=>{
  const {builtInConfig,compatibleQuestions}=await import('../../src/core/questionnaire')
  const base=sample(),doc=twoWearers(base)
  const config=structuredClone(builtInConfig)
  const category=[{id:'root',primary:null,secondary:[]},{id:'leaf',primary:'root',secondary:[]}]
  config.questions.push({id:'eyewear',label:'Eyewear',kind:'tag-selection',context:'appearance',
    tagKeys:['fixture/glasses.svg'],closedWorld:false,defaultVisible:true,includeDescendants:false})
  config.profiles[0].questions.push('eyewear')
  const before=questionnaire(doc,base.context,'quick',config,category)
  const step=before.visible.find(s=>s.id==='eyewear')!
  answer(doc,step,'answered')
  config.rules.push({id:'hide-art',context:'appearance',severity:'soft',priority:0,
    when:{op:'equals',target:'current',field:'id',value:step.entity.id},
    actions:[{type:'hideCategory',categoryId:'root'}]})
  const hidden=questionnaire(doc,base.context,'quick',config,category)
  expect(hidden.visible.find(s=>s.key===step.key)?.options).toHaveLength(0)
  expect(hidden.visible.find(s=>s.id==='eyewear'&&s.key!==step.key)?.options).toHaveLength(1)
  const archived=structuredClone(config)
  archived.questions.find(q=>q.id==='eyewear')!.archived=true
  archived.profiles[0].questions=archived.profiles[0].questions.filter(id=>id!=='eyewear')
  compatibleQuestions(config,archived)
  const after=questionnaire(doc,base.context,'quick',archived,category)
  expect(after.visible.some(s=>s.id==='eyewear')).toBe(false)
  expect(after.complete.find(s=>s.key===step.key)?.answer?.status).toBe('answered')
})

test('profile-specific guidance and ground validation share the active profile in the questionnaire',async()=>{
  const {builtInConfig}=await import('../../src/core/questionnaire')
  const base=sample(),doc=twoWearers(base)
  const config=structuredClone(builtInConfig)
  config.rules.push({id:'ground',activation:'ground',context:'scene',severity:'hard',priority:0,
    when:{op:'count',entityType:'character',comparison:'gte',value:1},actions:[{type:'require',questionId:'roster'}]},
    {id:'custom-hide',activation:'profile',context:'appearance',severity:'soft',priority:0,
      when:{op:'equals',target:'current',field:'id',value:'lookA'},actions:[{type:'hideQuestion',questionId:'appearance'}]})
  config.profiles.push({id:'custom',label:'Custom',questions:['roster','appearance','scene'],ruleIds:['custom-hide']})
  const quick=questionnaire(doc,base.context,'quick',config)
  const custom=questionnaire(doc,base.context,'custom',config)
  const outsideProfile=questionnaire(doc,base.context,'custom',config,[],false)
  expect(quick.blocked).toBe(true)
  expect(custom.blocked).toBe(true)
  expect(outsideProfile.blocked).toBe(true)
  expect(quick.visible.filter(s=>s.id==='appearance')).toHaveLength(2)
  expect(custom.visible.filter(s=>s.id==='appearance')).toHaveLength(1)
  expect(outsideProfile.visible.filter(s=>s.id==='appearance')).toHaveLength(2)
})

test('unconditional outfit category limits count linked performers once and distinguish tags from assignments',async()=>{
  const {evaluateRules}=await import('../../src/core/rules/evaluate')
  const {builtInConfig}=await import('../../src/core/questionnaire')
  const base=sample(),doc=twoWearers(base)
  const first=base.context.definitions.definitions[0]
  first.primaryCategoryId='primary-outfit'
  first.secondaryCategoryIds=['secondary']
  const second=structuredClone(first)
  second.key='native:9';second.displayName='Suit';second.primaryCategoryId='secondary'
  base.context.definitions.definitions.push(second)
  const tree=[{id:'clothing',primary:null,secondary:[]},{id:'outfits',primary:'clothing',secondary:[]},
    {id:'primary-outfit',primary:'outfits',secondary:[]},{id:'secondary',primary:'clothing',secondary:['outfits']}]
  const config=structuredClone(builtInConfig)
  config.rules.push({id:'outfit-limit',activation:'ground',context:'performer',severity:'hard',priority:0,
    when:{op:'always'},actions:[{type:'categoryCardinality',categoryId:'outfits',min:0,max:1}]})
  const read=()=>evaluateRules(config,doc,base.context,tree)
  expect(read().blocked).toBe(false)
  doc.appearances.push({...doc.appearances[0],id:'alternate'})
  doc.assignments.push({...doc.assignments[0],id:'same-outfit',slots:{subject:[{type:'appearance',id:'alternate'}]}})
  expect(read().blocked).toBe(false)
  const action=config.rules.at(-1)!.actions[0]
  if(action.type!=='categoryCardinality') throw Error('Expected category limit')
  action.countBy='assignments'
  expect(read().diagnostics[0].observed).toBe(2)
  action.countBy='tags'
  doc.assignments.push({...doc.assignments[0],id:'suit',tagKey:second.key,slots:{subject:[{type:'appearance',id:'alternate'}]}})
  expect(read().blocked).toBe(true)
  expect(read().diagnostics[0].observed).toBe(2)
  action.includeLinked=false
  expect(read().blocked).toBe(false)
  action.includeLinked=true
  action.includeDescendants=false
  // Both tags are in descendant leaves, including a secondary link.
  // The first tag's two memberships never duplicate its count.
  expect(read().blocked).toBe(false)
  action.includeDescendants=true
  expect(read().blocked).toBe(true)
})

test('category conditions distinguish confirmed facts, recorded counts and explicit exclusion',async()=>{
  const {evaluateRules}=await import('../../src/core/rules/evaluate')
  const {builtInConfig}=await import('../../src/core/questionnaire')
  const base=sample(),doc=twoWearers(base)
  const tree=[{id:'root',primary:null,secondary:[]},{id:'leaf',primary:'root',secondary:[]}]
  const config=structuredClone(builtInConfig)
  const condition={op:'hasCategory' as const,target:'current',categoryId:'root'}
  config.rules.push({id:'category',context:'appearance',severity:'soft',priority:0,when:condition,
    actions:[{type:'suggestCategory',categoryId:'root'}]})
  const evaluate=()=>evaluateRules(config,doc,base.context,tree)
  const state=()=>evaluate().decisions.find(d=>d.ruleId==='category'&&d.entity.id==='lookA')?.truth
  expect(state()).toBe(true)
  doc.assignments=doc.assignments.filter(f=>f.id!=='A')
  expect(state()).toBe('unknown')
  doc.reviewStates.push({questionId:'appearance',entity:{type:'appearance',id:'lookA'},status:'answered',
    explicitNone:false,excludedTagKeys:['fixture/glasses.svg']})
  expect(state()).toBe(false)
  config.rules.at(-1)!.when={...condition,op:'explicitAbsentCategory'}
  expect(state()).toBe(true)
  config.rules.at(-1)!.when={...condition,op:'categoryCount',comparison:'eq',value:0}
  expect(state()).toBe(true)
  config.rules.at(-1)!.when={...condition,categoryId:'missing'}
  expect(()=>evaluate()).toThrow(/missing/)
})

test('category limit also evaluates explicitly referenced performers without linked characters',async()=>{
  const {evaluateRules}=await import('../../src/core/rules/evaluate')
  const {builtInConfig}=await import('../../src/core/questionnaire')
  const base=sample(),doc=openScene(base)
  const first=base.context.definitions.definitions[0]
  first.signatures[0].slots[0].allowedTypes=['performer']
  first.signatures[0].id='performer'
  const second=structuredClone(first)
  second.key='native:9'
  base.context.definitions.definitions.push(second)
  for(const definition of [first,second]) doc.assignments.push({id:definition.key,tagKey:definition.key,signatureId:'performer',
    slots:{subject:[{type:'performer',id:base.context.performerIds[0]}]},origin:'manual',status:'confirmed',intervals:[]})
  const config=structuredClone(builtInConfig)
  config.rules.push({id:'limit',context:'performer',severity:'hard',priority:0,when:{op:'always'},
    actions:[{type:'categoryCardinality',categoryId:'leaf',min:0,max:1}]})
  const result=evaluateRules(config,doc,base.context,[{id:'root',primary:null,secondary:[]},{id:'leaf',primary:'root',secondary:[]}])
  expect(result.blocked).toBe(true)
  expect(result.diagnostics[0].observed).toBe(2)
})

test('soundtrack is an opt-in canonical profile question and rules may hide it without losing review',async()=>{
  const {builtInConfig,withSoundtrackQuestion}=await import('../../src/core/questionnaire')
  const base=sample(),doc=openScene(base)
  const legacy=structuredClone(builtInConfig)
  legacy.questions=legacy.questions.filter(q=>q.id!=='soundtrack')
  const config=withSoundtrackQuestion(legacy)
  expect(config.revision).toBe(legacy.revision)
  expect(config.profiles).toEqual(legacy.profiles)
  expect(questionnaire(doc,base.context,'quick',config).visible.some(s=>s.id==='soundtrack')).toBe(false)
  config.profiles[0].questions.push('soundtrack')
  const read=()=>questionnaire(doc,base.context,'quick',config)
  const step=read().visible.find(s=>s.id==='soundtrack')!
  expect(step.kind).toBe('song-usages')
  expect(step.options).toEqual([])
  answer(doc,step,'none')
  expect(read().visible.find(s=>s.id==='soundtrack')?.answer).toMatchObject({status:'answered',explicitNone:true})
  config.rules.push({id:'hide-soundtrack',context:'scene',severity:'soft',priority:0,activation:'profile',
    when:{op:'always'},actions:[{type:'hideQuestion',questionId:'soundtrack'}]})
  config.profiles[0].ruleIds=['hide-soundtrack']
  expect(read().visible.some(s=>s.id==='soundtrack')).toBe(false)
  expect(read().complete.find(s=>s.id==='soundtrack')?.answer).toMatchObject({status:'answered',explicitNone:true})
  config.profiles[0].ruleIds=[]
  expect(read().visible.find(s=>s.id==='soundtrack')?.answer).toMatchObject({status:'answered',explicitNone:true})
})


test('built-in Detailed groups each character with its appearances without changing authored order',()=>{
  const base=sample(),doc=twoWearers(base)
  const plan=questionnaire(doc,base.context,'detailed')
  const ordered=guidedSequence(plan.visible,doc,'detailed',builtInConfig)
  expect(ordered.map(s=>s.id)).toEqual(['roster','character','appearance','character','appearance','relationships','scene'])
  expect(ordered.map(s=>s.key).sort()).toEqual(plan.visible.map(s=>s.key).sort())
  const edited=structuredClone(builtInConfig);edited.revision++
  expect(guidedSequence(plan.visible,doc,'detailed',edited)).toEqual(plan.visible)
})

test('relationship selectors use role capacity, configured sources and context',()=>{
  const base=sample(),doc=twoWearers(base)
  const tag=base.context.definitions.definitions[0]
  tag.signatures.push(signature.parse({id:'group',slots:[{id:'members',label:'Members',min:2,max:null,allowedTypes:['appearance']}]}))
  const config=structuredClone(builtInConfig)
  const question=config.questions.find(q=>q.id==='relationships')!
  question.tagKeys=[tag.key]
  const relation=()=>questionnaire(doc,base.context,'detailed',config).complete.find(s=>s.id==='relationships')!
  expect(relation().relationshipOptions?.map(o=>o.signature.id)).toEqual(['group'])
  config.rules=[]
  config.profiles.forEach(p=>p.ruleIds=[])
  question.context='character'
  expect(relation().relationshipOptions).toEqual([])
  question.context='scene'
  question.tagKeys=[]
  expect(relation().relationshipOptions?.some(o=>o.signature.id==='group')).toBe(true)
  expect(relation().relationshipOptions?.some(o=>o.signature.id===tag.signatures[0].id)).toBe(false)
  const categories=[{id:'root',primary:null,secondary:[]},{id:'leaf',primary:'root',secondary:[]}]
  question.categoryId='root'
  const scoped=()=>questionnaire(doc,base.context,'detailed',config,categories)
  expect(scoped().complete.find(s=>s.id==='relationships')?.relationshipOptions).toEqual([])
  question.includeDescendants=true
  expect(scoped().complete.find(s=>s.id==='relationships')?.relationshipOptions?.map(o=>o.signature.id)).toEqual(['group'])
})
import {questionReferences,replaceQuestionReferences} from '../../src/core/rules/questions'
