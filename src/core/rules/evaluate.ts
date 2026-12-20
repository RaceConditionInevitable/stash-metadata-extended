import type { EntityRef, ReviewState } from '../model'
import { refKey } from '../relationships'
import { validateDomain } from '../validate'
import { parseRules, type RuleCategory, type TagFilter, type Expression, type Scope } from './config'
import { resolveActions, type Decision } from './resolve'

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
  categories: RuleCategory[], overrides: readonly string[] = []) {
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
  const recordings = new Set(scene.songUsages.map(u => u.recordingId))
  function entities(type: Scope, rows: {id:string}[]): Entity[] {
    return rows.map(data => ({type,id:data.id,data}))
  }
  const groups: Record<Scope, Entity[]> = {
    scene:[root], character:entities('character',scene.characters),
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
    return config.questions.some(q => q.kind === kind && status(root,q.id) === 'answered')
  }
  const rosterComplete = complete('roster')
  const usagesComplete = complete('song-usages')
  function count(entity: EntityRef, filter: TagFilter) {
    let n = 0
    for (const fact of scene.assignments) {
      spend()
      if (fact.status !== 'confirmed' || fact.tagKey !== filter.tagKey ||
        (filter.signatureId && fact.signatureId !== filter.signatureId)) continue
      if (Object.entries(fact.slots).some(([slot,refs]) =>
        (!filter.slotId || filter.slotId === slot) && refs.some(ref => {
          spend()
          return ref.type === entity.type && ref.id === entity.id
        }))) n++
    }
    return n
  }
  const questions = new Map(config.questions.map(q => [q.id,q]))
  function excluded(entity: EntityRef, key: string) {
    for (const review of reviews.get(refKey(entity))?.values() ?? []) {
      spend()
      if (review.status !== 'answered') continue
      if (review.excludedTagKeys.includes(key)) return true
      const q = questions.get(review.questionId)
      if (q?.context === entity.type && q.closedWorld && review.explicitNone && q.tagKeys.includes(key)) return true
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
    if (actual == null || (node.field === 'gender' && String(actual).trim().toLowerCase() === 'unknown')) return 'unknown'
    return node.op === 'equals' ? actual === node.value : compare(actual,node.comparison,node.value)
  }

  const decisions: Decision[] = []
  for (const rule of config.rules) {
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
