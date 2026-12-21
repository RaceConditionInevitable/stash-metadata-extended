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
