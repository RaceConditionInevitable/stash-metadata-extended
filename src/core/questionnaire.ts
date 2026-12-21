import {answerKey} from './sceneEdit'
import type {Assignment,Context,Definition,EntityRef,ReviewState,Scene,Signature} from './model'
import {newFact,participants} from './facts'
import {refKey} from './relationships'
import {parseRules} from './rules/config'
import {evaluateRules} from './rules/evaluate'
import {validateDomain} from './validate'

export const profiles = ['quick','detailed'] as const
export type Profile = typeof profiles[number]
export const profileRevision = 1
export const prompts = {
  roster:'Who appears in this scene?',
  character:'Review character details',
  appearance:'Review this appearance',
  relationships:'Which relationships occur?',
  scene:'Review scene details and tags'
}
export type Question = keyof typeof prompts
export type Step = {
  id:Question, key:string, entity:EntityRef, label:string, hidden:boolean,
  answer?:ReviewState, options:Option[]
}
type Option = {definition:Definition, signature:Signature}
export type Answer = ReviewState['status']|'none'

const config = {
  schema_version:1, revision:profileRevision,
  profiles:[
    {id:'quick',label:'Quick',questions:['roster','appearance','scene']},
    {id:'detailed',label:'Detailed',questions:Object.keys(prompts)}
  ],
  questions:[
    {id:'roster',kind:'roster',context:'scene'},
    {id:'character',kind:'review',context:'character'},
    {id:'appearance',kind:'review',context:'appearance'},
    {id:'relationships',kind:'relationship-editor',context:'scene'},
    {id:'scene',kind:'review',context:'scene'}
  ],
  rules:[{
    id:'pair-required',context:'scene',severity:'soft',
    when:{op:'count',entityType:'character',comparison:'lt',value:2},
    actions:[{type:'hideQuestion',questionId:'relationships'}]
  }]
}
const validated = parseRules(config,[],[])

export function answer(doc:Scene,step:Step,value:Answer) {
  const at=doc.reviewStates.findIndex(r=>answerKey(r.questionId,r.entity)===step.key)
  const remaining=doc.reviewStates.slice()
  if(at>=0) remaining.splice(at,1)
  if(value!=='unreviewed') {
    const ref={questionId:step.id,entity:{...step.entity}}
    remaining.splice(at<0?remaining.length:at,0,value==='answered' || value==='none'
      ? {...ref,status:'answered',explicitNone:value==='none',
        excludedTagKeys:value==='none'?[...new Set(step.options.map(o=>o.definition.key))]:
          step.answer?.status==='answered' && !step.answer.explicitNone?step.answer.excludedTagKeys:[]}
      : {...ref,status:value})
  }
  doc.reviewStates=remaining
}

export function selected(doc:Scene,step:Step,option:Option) {
  return doc.assignments.filter(f=>f.tagKey===option.definition.key && f.signatureId===option.signature.id &&
    f.slots[option.signature.slots[0].id]?.some(r=>refKey(r)===refKey(step.entity)))
}

export function toggleOption(doc:Scene,step:Step,option:Option,id:string) {
  const [fact]=selected(doc,step,option)
  if(fact) {
    if(fact.origin!=='manual' || fact.intervals.length || fact.status!=='confirmed' || fact.timing==='whole-file')
      throw Error('Review this assignment in Relationships.')
    doc.assignments=doc.assignments.filter(f=>f.id!==fact.id)
  } else {
    const next=newFact(id,option.definition,option.signature,doc.sceneId)
    next.slots[option.signature.slots[0].id]=[{...step.entity}]
    doc.assignments.push(next)
  }
  if(step.options.some(o=>selected(doc,step,o).some(f=>f.status==='confirmed'))) answer(doc,step,'answered')
  else if(step.answer?.status!=='answered' || !step.answer.excludedTagKeys.length) answer(doc,step,'unreviewed')
}

// A role correction can change the answer for two different entities. Compare
// confirmed selections only after the whole edit validates, never during a half-filled role.
export function syncSelections(doc:Scene,steps:Step[],before:Assignment[]) {
  const prior={...doc,assignments:before}
  for(const step of steps) {
    if(step.hidden || !step.options.length) continue
    const keys=(scene:Scene)=>step.options.filter(option=>
      selected(scene,step,option).some(f=>f.status==='confirmed'))
    const old=keys(prior), current=keys(doc)
    if(current.length===old.length && current.every((item,i)=>item===old[i])) continue
    const state=step.answer
    if(state?.status==='answered' && (state.explicitNone || state.excludedTagKeys.length)) continue
    if(current.length) {
      if(state?.status!=='answered') answer(doc,step,'answered')
    } else if(state?.status==='answered') answer(doc,step,'unreviewed')
  }
}

export function progress(steps:Step[]) {
  const applicable=steps.filter(s=>!s.hidden)
  const reviewed=applicable.filter(s=>s.answer && s.answer.status!=='unreviewed').length
  return {reviewed,total:applicable.length,percent:applicable.length?Math.round(100*reviewed/applicable.length):null}
}

export function questionnaire(doc:Scene,context:Context,profile:Profile) {
  const ctx={...context,performerIds:[...new Set([...context.performerIds,
    ...doc.characters.flatMap(c=>c.performerId?[c.performerId]:[])])]}
  // An incomplete role or interval is editable. Never infer absence from an invalid draft.
  const check=validateDomain(doc,ctx)
  let result:ReturnType<typeof evaluateRules>|undefined
  let limit=false
  if(check.ok) {
    try {result=evaluateRules(config,doc,ctx,[])}
    catch {limit=true}
  }
  const hidden=new Set(result?.applicability.flatMap(d=>d.action.type==='hideQuestion'
    ?[answerKey(d.action.questionId,d.entity)]:[]))
  const answers=new Map(doc.reviewStates.map(r=>[answerKey(r.questionId,r.entity),r]))
  const options=context.definitions.definitions.flatMap(definition=>definition.signatures
    .filter(s=>s.slots.length===1 && s.slots[0].max===1 && s.intervalPolicy!=='required' && !s.repeatable)
    .map(signature=>({definition,signature})))
  const entities=participants(doc,[]).options
  const steps=new Map<string,Step>()
  const order=validated.profiles.find(p=>p.id===profile)!.questions
  // Definitions are canonical, independent of all primary and secondary category paths.
  for(const question of validated.questions) {
    const id=question.id as Question
    const scope=question.context
    for(const {ref:entity,label} of entities) {
      if(entity.type!==scope) continue
      const key=answerKey(id,entity)
      steps.set(key,{id,key,entity,label,hidden:hidden.has(key),answer:answers.get(key),
        options:id==='roster'||id==='relationships'?[]:
          options.filter(o=>o.signature.slots[0].allowedTypes.includes(scope))})
    }
  }
  const complete=[...steps.values()]
  const all=order.flatMap(id=>complete.filter(step=>step.id===id))
  const visible=all.filter(s=>!s.hidden)
  const conflicts=complete.filter(s=>s.answer?.status==='answered' && s.answer.explicitNone &&
    (s.id==='roster'?doc.characters.length:s.id==='relationships'?
      doc.assignments.some(f=>f.status==='confirmed' && Object.values(f.slots).flat().length>1):
      s.options.some(o=>selected(doc,s,o).some(f=>f.status==='confirmed'))))
  return {all,complete,visible,progress:progress(all),conflicts,blocked:limit || !!result?.blocked,limit,valid:check.ok}
}
