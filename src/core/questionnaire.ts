import {answerKey} from './sceneEdit'
import {performerGenders,type CharacterProfile} from './identity'
import type {Assignment,Context,Definition,EntityRef,ReviewState,Scene,Signature} from './model'
import {newFact,participants} from './facts'
import {refKey} from './relationships'
import {parseRules,ruleSchema,type RuleConfig,type RuleCategory} from './rules/config'
import {evaluateRules} from './rules/evaluate'
import {validateDomain} from './validate'
import {links} from './taxonomy'

export const profiles = ['quick','detailed'] as const
export type Profile = string
export const profileRevision = 1
export const prompts = {
  roster:'Who appears in this scene?',
  character:'Review character details',
  appearance:'Review this appearance',
  relationships:'Which relationships occur?',
  scene:'Review scene details and tags',
  soundtrack:'Which songs are used in this scene?'
}
export type Question = string
export type Step = {
  id:Question, prompt?:string, kind?:string, key:string, entity:EntityRef, label:string, hidden:boolean,
  answer?:ReviewState, options:Option[], relationshipOptions?:Option[]
}
type Option = {definition:Definition, signature:Signature}
export type Answer = ReviewState['status']|'none'

// A relationship can comprise a group in one slot or several independent roles.
// A single-member property is handled by its entity question instead.
export function isRelationshipSignature(s:Signature) {
  return s.slots.length>1 || s.slots.some(slot=>slot.max===null||slot.max>1)
}

export function isGuidedSignature(s:Signature) {
  return s.slots.length===1 && s.slots[0].max===1 && s.intervalPolicy!=='required' && !s.repeatable
}

const config = {
  schema_version:1, revision:profileRevision,
  profiles:[
    {id:'quick',label:'Quick',questions:['roster','appearance','scene']},
    {id:'detailed',label:'Detailed',questions:['roster','character','appearance','relationships','scene'],ruleIds:['pair-required']}
  ],
  questions:[
    {id:'roster',kind:'roster',context:'scene'},
    {id:'character',kind:'review',context:'character'},
    {id:'appearance',kind:'review',context:'appearance'},
    {id:'relationships',kind:'relationship-editor',context:'scene'},
    {id:'scene',kind:'review',context:'scene'},
    {id:'soundtrack',kind:'song-usages',context:'scene',availableFrom:'M11'}
  ],
  rules:[{
    id:'pair-required',activation:'profile',context:'scene',severity:'soft',
    when:{op:'count',entityType:'character',comparison:'lt',value:2},
    actions:[{type:'hideQuestion',questionId:'relationships'}]
  }]
}
export const builtInConfig = ruleSchema.parse(config)

// M10 and early M11 configurations predate the optional soundtrack question.
// Expose its canonical definition without enrolling it in existing profiles.
export function withSoundtrackQuestion(configuration:RuleConfig):RuleConfig {
  if(configuration.questions.some(q=>q.kind==='song-usages'||q.id==='soundtrack')) return configuration
  return {...configuration,questions:[...configuration.questions,
    ruleSchema.shape.questions.element.parse(builtInConfig.questions.find(q=>q.id==='soundtrack'))]}
}

export function compatibleQuestions(before:RuleConfig, after:RuleConfig) {
  for(const old of before.questions) {
    const next=after.questions.find(q=>q.id===old.id)
    const identity=(q:typeof old)=>JSON.stringify({...q,name:undefined,label:undefined,archived:undefined})
    if(!next || identity(old)!==identity(next)) throw Error("Existing question "+old.id+" is referenced by saved answers or drafts. Create a new question and change profile membership instead.")
  }
  for(const old of before.profiles) if(!after.profiles.some(p=>p.id===old.id)) throw Error("Keep existing profile "+old.id+" for draft recovery.")
}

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

export function questionnaire(doc:Scene,context:Context,profile:Profile, configuration:RuleConfig=builtInConfig,categories:RuleCategory[]=[],useProfileRules=true,profiles:readonly CharacterProfile[] = []) {
  let validated:RuleConfig
  try {validated=parseRules(configuration,context.definitions.definitions,categories)}
  catch {return {all:[],complete:[],visible:[],progress:progress([]),conflicts:[],blocked:true,limit:true,valid:false,result:undefined,profiles:configuration.profiles}}
  const ctx={...context,performerIds:[...new Set([...context.performerIds,...profiles.map(p=>p.id)])],
    performerGenders:{...context.performerGenders,...performerGenders(profiles)}}
  // An incomplete role or interval is editable. Never infer absence from an invalid draft.
  const check=validateDomain(doc,ctx)
  let result:ReturnType<typeof evaluateRules>|undefined
  let limit=false
  if(check.ok) {
    try {result=evaluateRules(configuration,doc,ctx,categories,[],useProfileRules?(validated.profiles.find(p=>p.id===profile)??validated.profiles[0])?.id:undefined)}
    catch {limit=true}
  }
  const visibility=new Map(result?.applicability.flatMap(d=>d.action.type==='hideQuestion'||d.action.type==='showQuestion'
    ?[[answerKey(d.action.questionId,d.entity),d.action.type==='showQuestion'] as const]:[]))
  const categoryVisibility=new Map(result?.applicability.flatMap(d=>d.action.type==='hideCategory'||d.action.type==='showCategory'
    ?[[answerKey(d.action.categoryId,d.entity),d.action.type==='showCategory'] as const]:[]))
  const tree=new Map(categories.map(c=>[c.id,c]))
  const categoryCache=new Map<string,boolean>()
  function categoryVisible(id:string,entity:EntityRef):boolean {
    if(!categoryVisibility.size) return true
    const pending=[id]
    while(pending.length) {
      const current=pending[pending.length-1],key=answerKey(current,entity)
      if(categoryCache.has(key)) {pending.pop();continue}
      const direct=categoryVisibility.get(key),category=tree.get(current)
      const parents=category?links(category):[]
      const missing=parents.filter(parent=>!categoryCache.has(answerKey(parent,entity)))
      if(direct!==undefined || !missing.length) {
        categoryCache.set(key,direct??(!parents.length||parents.some(parent=>categoryCache.get(answerKey(parent,entity)))))
        pending.pop()
      } else pending.push(...missing)
    }
    return categoryCache.get(answerKey(id,entity))??true
  }
  const answers=new Map(doc.reviewStates.map(r=>[answerKey(r.questionId,r.entity),r]))
  const allOptions=context.definitions.definitions.flatMap(definition=>definition.signatures.map(signature=>({definition,signature})))
  const options=allOptions.filter(o=>isGuidedSignature(o.signature))
  const people=new Map(profiles.map(p=>[p.id,p.name]))
  const allowed=new Set([...doc.characters.flatMap(c=>c.performerId?[c.performerId]:[]),
    ...doc.assignments.flatMap(f=>Object.values(f.slots).flat()).concat(doc.reviewStates.map(s=>s.entity))
      .filter(r=>r.type==='performer').map(r=>r.id)])
  for(const id of people.keys()) if(!allowed.has(id)) people.delete(id)
  for(const id of allowed) if(!people.has(id)) people.set(id,'Performer #'+id)
  const entities=participants(doc,[...people].map(([id,name])=>({id,name}))).options
  const recordings=new Set(doc.songUsages.map(u=>u.recordingId))
  for(const recording of context.registry.recordings) {
    if(recordings.has(recording.id)) entities.push({ref:{type:'recording',id:recording.id},label:recording.version})
  }
  const steps=new Map<string,Step>()
  const order=(validated.profiles.find(p=>p.id===profile)??validated.profiles[0])?.questions??[]
  // Definitions are canonical, independent of all primary and secondary category paths.
  for(const question of validated.questions) {
    const id=question.id as Question
    const scope=question.context
    for(const {ref:entity,label} of entities) {
      if(entity.type!==scope) continue
      const key=answerKey(id,entity)
      steps.set(key,{id,key,entity,label,prompt:question.label??prompts[id as keyof typeof prompts]??id,kind:question.kind,hidden:!!question.archived||!(visibility.get(key)??(question.defaultVisible||!!result?.unresolved.some(d=>'questionId' in d.action && d.action.questionId===id && answerKey(id,d.entity)===key))),answer:answers.get(key),
        relationshipOptions:question.kind==='relationship-editor'&&!question.archived?allOptions.filter(o=>
          isRelationshipSignature(o.signature) && (scope==='scene'||o.signature.slots.some(s=>s.allowedTypes.includes(scope))) &&
          (!(question.categoryId||question.tagKeys.length)||question.tagKeys.includes(o.definition.key)) &&
          [o.definition.primaryCategoryId,...o.definition.secondaryCategoryIds].some(category=>categoryVisible(category,entity))):undefined,
        options:question.archived||question.kind==='roster'||question.kind==='relationship-editor'||question.kind==='song-usages'?[]:
          options.filter(o=>o.signature.slots[0].allowedTypes.includes(scope) && (question.kind!=='tag-selection'||question.tagKeys.includes(o.definition.key)) &&
            [o.definition.primaryCategoryId,...o.definition.secondaryCategoryIds].some(category=>categoryVisible(category,entity)))})
    }
  }
  const complete=[...steps.values()]
  const all=order.flatMap(id=>complete.filter(step=>step.id===id))
  const enrolled=new Set(all.map(step=>step.key))
  // Active requirement rules can add a specific question/context to a profile.
  const required=new Set(result?.validation.flatMap(d=>d.action.type==='require'||d.action.type==='completeness'
    ?[answerKey(d.action.questionId,d.entity)]:[]))
  all.push(...complete.filter(step=>required.has(step.key)&&!enrolled.has(step.key)))
  const visible=all.filter(s=>!s.hidden)
  const conflicts=complete.filter(s=>s.answer?.status==='answered' && s.answer.explicitNone &&
    (s.kind==='roster'?doc.characters.length:s.kind==='song-usages'?doc.songUsages.length:s.kind==='relationship-editor'?
      doc.assignments.some(f=>f.status==='confirmed' && Object.values(f.slots).flat().length>1 && s.relationshipOptions?.some(o=>o.definition.key===f.tagKey&&o.signature.id===f.signatureId) && (s.entity.type==='scene'||Object.values(f.slots).flat().some(r=>refKey(r)===refKey(s.entity)))):
      s.options.some(o=>s.answer?.status==='answered' && s.answer.excludedTagKeys.includes(o.definition.key) && selected(doc,s,o).some(f=>f.status==='confirmed'))))
  return {all,complete,visible,progress:progress(all),conflicts,blocked:limit || !!result?.blocked,limit,valid:check.ok,result,profiles:validated.profiles}
}

// Only the unchanged built-in Detailed sequence has a known ordering contract.
// Authored profiles and configurations retain their declared question order.
export function guidedSequence(steps:Step[],doc:Scene,profile:Profile,configuration:RuleConfig) {
  const selected=configuration.profiles.find(p=>p.id===profile)
  const builtIn=builtInConfig.profiles.find(p=>p.id==='detailed')
  if(profile!=='detailed'||configuration.revision!==builtInConfig.revision||
    JSON.stringify(selected)!==JSON.stringify(builtIn)||JSON.stringify(configuration.rules)!==JSON.stringify(builtInConfig.rules)) return steps
  const individual=steps.filter(s=>s.id==='character'||s.id==='appearance')
  if(!individual.length)return steps
  const grouped=doc.characters.flatMap(c=>individual.filter(s=>s.entity.id===c.id||doc.appearances.some(a=>a.id===s.entity.id&&a.characterId===c.id)))
  if(grouped.length!==individual.length)return steps
  let index=0
  return steps.map(s=>s.id==='character'||s.id==='appearance'?grouped[index++]:s)
}
