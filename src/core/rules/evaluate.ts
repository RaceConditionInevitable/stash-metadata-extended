import type { EntityRef, ReviewState } from '../model'
import {normalizeGender} from '../gender'
import { refKey } from '../relationships'
import { validateDomain } from '../validate'
import { parseRules, activeRules, categoryTagKeys, categorySubjectTypes, type RuleCategory, type CountFilter, type CategoryFilter, type Expression, type Scope } from './config'
import { resolveActions, type Decision } from './resolve'
import { hasUnrepresentedPerformers, identityGender } from '../identity'

export type Truth = boolean | 'unknown'
type Entity = EntityRef & { type: Scope, data: object }

function compare(n: number, op: string, value: number) {
  switch (op) {
    case 'lt': return n < value
    case 'lte': return n <= value
    case 'gt': return n > value
    case 'gte': return n >= value
    default: return n === value
  }
}

// A predicate may match any count in [low, high]. Equality can change twice.
function range(low: number, high: number, op: string, value: number): Truth {
  if (op === 'eq' && low !== high && low <= value && value <= high) return 'unknown'
  const result = compare(low, op, value)
  return result === compare(high, op, value) ? result : 'unknown'
}

export function evaluateRules(input: unknown, rawScene: unknown, rawContext: unknown,
  categories: RuleCategory[], overrides: readonly string[] = [], profileId?:string, previewRuleId?:string) {
  const validated = validateDomain(rawScene, rawContext)
  if (!validated.ok) throw new Error(JSON.stringify(validated.issues))
  const { scene, context } = validated
  const config = parseRules(input, context.definitions.definitions, categories)
  let budget = 100000
  function spend() {
    if (--budget < 0) throw new Error('Rule evaluation limit exceeded')
  }

  const root: Entity = { type:'scene', id:scene.sceneId, data:{
    id:scene.sceneId, durationSeconds:context.durationSeconds ?? scene.durationSeconds
  } }
  const performers = new Set(scene.characters.map(c => c.performerId))
  // A performer can also be explicitly referenced by an assignment or review
  // even before a local character has been identified.
  for(const fact of scene.assignments) for(const refs of Object.values(fact.slots)) for(const ref of refs) {
    spend()
    if(ref.type==='performer') performers.add(ref.id)
  }
  for(const review of scene.reviewStates) {
    spend()
    if(review.entity.type==='performer') performers.add(review.entity.id)
  }
  const recordings = new Set(scene.songUsages.map(u => u.recordingId))
  function entities(type: Scope, rows: {id:string}[]): Entity[] {
    return rows.map(data => ({type,id:data.id,data}))
  }
  const groups: Record<Scope, Entity[]> = {
    scene:[root], character:entities('character',scene.characters.map(c=>({...c,gender:identityGender(c,context.performerGenders)}))),
    appearance:entities('appearance',scene.appearances), song_usage:entities('song_usage',scene.songUsages),
    performer:entities('performer',context.performerIds.filter(id => performers.has(id)).map(id => ({id}))),
    recording:entities('recording',context.registry.recordings.filter(r => recordings.has(r.id)))
  }
  const reviews = new Map<string, Map<string,ReviewState>>()
  for (const review of scene.reviewStates) {
    const key = refKey(review.entity)
    const byQuestion = reviews.get(key) ?? new Map<string,ReviewState>()
    byQuestion.set(review.questionId, review)
    reviews.set(key,byQuestion)
  }
  function status(entity: EntityRef, id: string) {
    return reviews.get(refKey(entity))?.get(id)?.status ?? 'unreviewed'
  }
  function complete(kind: 'roster'|'song-usages') {
    return config.questions.some(q => !q.archived && q.kind === kind && status(root,q.id) === 'answered')
  }
  const rosterComplete = complete('roster')&&!hasUnrepresentedPerformers(scene,context.nativePerformerIds??[])
  const usagesComplete = complete('song-usages') || status(root,'soundtrack')==='answered'
  const definitions=context.definitions.definitions
  const byTag=new Map(definitions.map(d=>[d.key,d]))
  const categoryKeys=new Map<string,Set<string>>()
  function keysFor(filter:CategoryFilter) {
    const key=JSON.stringify([filter.categoryId,filter.includeDescendants!==false])
    let keys=categoryKeys.get(key)
    if(!keys) {
      // The taxonomy traversal and definition scan are bounded by the same budget.
      for(const row of categories) spend()
      for(const row of definitions) spend()
      keys=categoryTagKeys(filter,definitions,categories)
      categoryKeys.set(key,keys)
    }
    return keys
  }
  function related(entity:EntityRef,filter:CategoryFilter):EntityRef[] {
    const subjects:EntityRef[]=[entity]
    if(categorySubjectTypes(entity.type,filter.includeLinked).length===1) return subjects
    const characters=scene.characters.filter(c=>{
      spend()
      return entity.type==='performer'?c.performerId===entity.id:c.id===entity.id
    })
    const ids=new Set(characters.map(c=>c.id))
    if(entity.type==='performer') for(const c of characters) subjects.push({type:'character',id:c.id})
    for(const a of scene.appearances) {
      spend()
      if(ids.has(a.characterId)) subjects.push({type:'appearance',id:a.id})
    }
    return subjects
  }
  function count(entity: EntityRef, filter: CountFilter) {
    const category='categoryId' in filter
    const keys=category?keysFor(filter):new Set([filter.tagKey])
    const subjects=new Set((category?related(entity,filter):[entity]).map(refKey))
    let n=0
    const distinct=new Set<string>()
    for (const fact of scene.assignments) {
      spend()
      if (fact.status !== 'confirmed' || !keys.has(fact.tagKey) ||
        (!category && filter.signatureId && fact.signatureId !== filter.signatureId)) continue
      if (Object.entries(fact.slots).some(([slot,refs]) =>
        (category || !filter.slotId || filter.slotId === slot) && refs.some(ref => {
          spend()
          return subjects.has(refKey(ref))
        }))) {
        n++
        distinct.add(fact.tagKey)
      }
    }
    return category && filter.countBy!=='assignments'?distinct.size:n
  }
  const questions = new Map(config.questions.map(q => [q.id,q]))
  function excluded(entity: EntityRef, key: string) {
    for (const review of reviews.get(refKey(entity))?.values() ?? []) {
      spend()
      if (review.status !== 'answered') continue
      if (review.excludedTagKeys.includes(key)) return true
      const q = questions.get(review.questionId)
      if (q?.context === entity.type && !q.archived && q.closedWorld && review.explicitNone && !review.excludedTagKeys.length && q.tagKeys.includes(key)) return true
    }
    return false
  }

  // Check contradictions independently of boolean short circuits or visibility.
  const contradictions = new Map<string,{entity:EntityRef,tagKey:string}>()
  for (const fact of scene.assignments) {
    if (fact.status !== 'confirmed') continue
    for (const refs of Object.values(fact.slots)) {
      for (const entity of refs) {
        spend()
        if (excluded(entity,fact.tagKey)) {
          contradictions.set(JSON.stringify([refKey(entity),fact.tagKey]),{entity,tagKey:fact.tagKey})
        }
      }
    }
  }

  function evaluate(node: Expression, env: Map<string, Entity>): Truth {
    spend()
    if(node.op==='always') return true
    if ('args' in node) {
      const decisive = node.op === 'any'
      let result: Truth = !decisive
      for (const child of node.args) {
        const value = evaluate(child, env)
        if (value === decisive) return decisive
        if (value === 'unknown') result = value
      }
      return result
    }
    if ('arg' in node) {
      const value = evaluate(node.arg,env)
      return value === 'unknown' ? value : !value
    }
    if ('entityType' in node) {
      let low = 0
      let possible = 0
      const inner = new Map(env)
      for (const entity of groups[node.entityType]) {
        spend()
        if (node.of && Reflect.get(entity.data,'characterId') !== env.get(node.of)!.id) continue
        if (node.as) inner.set(node.as,entity)
        const match = node.where ? evaluate(node.where,inner) : true
        if (match === true) low++
        if (match !== false) possible++
        if (node.op === 'exists' && low) return true
      }
      const closed = node.entityType === 'song_usage' ? usagesComplete : node.of || rosterComplete
      const high = closed ? possible : Infinity
      return node.op === 'exists' ? range(low,high,'gte',1) : range(low,high,node.comparison,node.value)
    }
    const entity = env.get(node.target)!
    if ('categoryId' in node) {
      const n=count(entity,node)
      if(node.op==='categoryCount') return compare(n,node.comparison,node.value)
      const subjects=related(entity,node)
      let allExcluded=true,eligible=false
      for(const key of keysFor(node)) {
        const definition=byTag.get(key)!
        for(const subject of subjects) {
          spend()
          if(!definition.signatures.some(s=>s.slots.some(slot=>slot.allowedTypes.includes(subject.type)))) continue
          eligible=true
          if(contradictions.has(JSON.stringify([refKey(subject),key]))) return 'unknown'
          if(!excluded(subject,key)) allExcluded=false
        }
      }
      const absent=eligible&&allExcluded&&((node.includeLinked===false)||entity.type!=='performer'||rosterComplete)
      if(node.op==='explicitAbsentCategory') return absent
      return n>0?true:absent?false:'unknown'
    }
    if ('tagKey' in node) {
      const present = count(entity,node) > 0
      const absent = excluded(entity,node.tagKey)
      if (contradictions.has(JSON.stringify([refKey(entity),node.tagKey]))) return 'unknown'
      if (node.op === 'explicitAbsent') return absent
      return present ? true : absent ? false : 'unknown'
    }
    if (node.op === 'reviewed') {
      const state = status(entity,node.questionId)
      return node.status ? state === node.status : state !== 'unreviewed'
    }
    const actual = Reflect.get(entity.data,node.field)
    if(node.op==='equals'&&node.field==='gender') {
      const gender=normalizeGender(actual)
      return gender?gender===normalizeGender(node.value):'unknown'
    }
    if (actual == null) return 'unknown'
    return node.op === 'equals' ? actual === node.value : compare(actual,node.comparison,node.value)
  }

  const decisions: Decision[] = []
  const selected=previewRuleId===undefined?activeRules(config,profileId):config.rules.filter(rule=>rule.id===previewRuleId)
  for (const rule of selected) {
    for (const entity of groups[rule.context]) {
      const truth = evaluate(rule.when,new Map([['current',entity],['scene',root]]))
      for (const action of rule.actions) {
        spend()
        decisions.push({ruleId:rule.id,priority:rule.priority,severity:rule.severity,
          entity:{type:entity.type,id:entity.id},truth,action})
      }
    }
  }
  const scope = [context.instanceId,scene.sceneId,scene.fileId,scene.revision,config.revision]
  const result = resolveActions(decisions, status, count, overrides, scope)
  return {
    ...result,
    evidenceConflicts: [...contradictions.values()],
    blocked: result.blocked || contradictions.size > 0
  }
}
