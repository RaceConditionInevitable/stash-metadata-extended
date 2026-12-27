import {expect,test} from 'vitest'
import {summarize,percent,emptyCompleteness} from '../../src/core/completeness'
import {questionnaire,answer,builtInConfig} from '../../src/core/questionnaire'
import {sample,twoWearers} from '../m3/sample'

test('applicable context counts distinguish unknown, unanswered and explicit N/A',()=>{
  const base=sample(),doc=twoWearers(base)
  const read=()=>questionnaire(doc,base.context,'quick')
  const steps=read().visible
  answer(doc,steps[0],'reviewed-unknown')
  answer(doc,steps[1],'not-applicable')
  const result=summarize(read())
  expect(result.total).toEqual({total:4,reviewed:2,unknown:1,unanswered:2,notApplicable:1})
  expect(result.contexts.get('appearance')?.total).toBe(2)
  expect(percent(result.total)).toBe('50%')
  expect(percent(emptyCompleteness())).toBe('N/A')
  const hidden=structuredClone(builtInConfig)
  hidden.questions.forEach(q=>q.defaultVisible=false)
  expect(percent(summarize(questionnaire(doc,base.context,'quick',hidden)).total)).toBe('N/A')
})

test('active requirements add the exact entity question once and preserve hidden reviews',()=>{
  const base=sample(),doc=twoWearers(base)
  const config=structuredClone(builtInConfig)
  config.rules.push({id:'extra',context:'character',severity:'soft',priority:0,activation:'ground',
    when:{op:'always'},actions:[{type:'require',questionId:'character'},{type:'completeness',questionId:'character'}]})
  const read=()=>questionnaire(doc,base.context,'quick',config)
  expect(read().visible.filter(s=>s.id==='character')).toHaveLength(2)
  expect(summarize(read()).contexts.get('character')?.unanswered).toBe(2)
  answer(doc,read().visible.find(s=>s.id==='character')!,'reviewed-unknown')
  expect(summarize(read()).contexts.get('character')?.unknown).toBe(1)
})

test('hidden reviews do not count and explicit absence is distinct from unknown and N/A',()=>{
  const base=sample(),doc=twoWearers(base)
  doc.assignments=[]
  const before=questionnaire(doc,base.context,'quick')
  expect(before.visible).toHaveLength(4)
  answer(doc,before.visible[1],'none')
  answer(doc,before.visible[2],'reviewed-unknown')
  answer(doc,before.visible[3],'not-applicable')
  const summary=summarize(questionnaire(doc,base.context,'quick'))
  expect(summary.total).toEqual({total:4,reviewed:3,unknown:1,unanswered:1,notApplicable:1})
  expect(doc.reviewStates.find(state=>state.status==='answered')).toMatchObject({explicitNone:true})
  const hidden=structuredClone(builtInConfig)
  hidden.questions.find(question=>question.id==='appearance')!.defaultVisible=false
  const hiddenSummary=summarize(questionnaire(doc,base.context,'quick',hidden))
  expect(hiddenSummary.total).toEqual({total:2,reviewed:1,unknown:0,unanswered:1,notApplicable:1})
  expect(hiddenSummary.contexts.has('appearance')).toBe(false)
  expect(hiddenSummary.total.reviewed).not.toBe(3)
})

test('native-only performers do not create local character questions and missing native gender stays unknown',async()=>{
  const {newCharacter,linkPerformer,sceneSchema}=await import('../../src/core/model')
  const {identityGender}=await import('../../src/core/identity')
  const base=sample()
  const empty=sceneSchema.parse({
    schema_version:1,revision:1,sceneId:base.context.sceneId,fileId:base.context.fileId,
    instanceId:base.context.instanceId,characters:[],appearances:[],songUsages:[],
    assignments:[],externalNativeTagKeys:[],reviewStates:[]
  })
  const context={...base.context,performerIds:['b'],performerGenders:{}}
  expect(questionnaire(empty,context,'detailed').visible.filter(step=>step.entity.type==='character')).toHaveLength(0)
  expect(questionnaire(empty,context,'detailed').visible.find(step=>step.id==='roster')?.entity.type).toBe('scene')
  const pair=newCharacter('c','look','Local')
  const linked=sceneSchema.parse({...empty,characters:[linkPerformer(pair.character,'b')],appearances:[pair.appearance]})
  linked.characters[0].gender='MALE'
  expect(identityGender(linked.characters[0],{})).toBeUndefined()
  expect(identityGender(linked.characters[0],{b:null})).toBeUndefined()
  expect(questionnaire(linked,context,'detailed').visible.filter(step=>step.id==='character')).toHaveLength(1)
})
