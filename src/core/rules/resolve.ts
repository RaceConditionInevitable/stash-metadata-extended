import type { EntityRef, ReviewState } from '../model'
import { refKey } from '../relationships'
import type { Action, Rule, TagFilter } from './config'
import type { Truth } from './evaluate'

export type Decision = Pick<Rule,'severity'|'priority'> & {
  ruleId: string, entity: EntityRef, truth: Truth, action: Action
}
type Diagnostic = {
  id: string, code: 'conflict'|'required'|'disallowed'|'cardinality'|'hidden-answer',
  decisions: Decision[], severity: Rule['severity'], overridden: boolean
}

function phase({action}: Decision) {
  switch (action.type) {
    case 'showQuestion': case 'hideQuestion': case 'showCategory': case 'hideCategory': return 0
    case 'require': case 'disallow': case 'cardinality': case 'completeness': return 1
    default: return 2
  }
}

function order(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

export function resolveActions(decisions: Decision[],
  status: (entity: EntityRef, id: string) => ReviewState['status'],
  count: (entity: EntityRef, filter: TagFilter) => number,
  overrides: readonly string[], scope: (string|number)[]) {
  decisions.sort((a,b) => phase(a)-phase(b) || b.priority-a.priority ||
    order(a.ruleId,b.ruleId) || order(refKey(a.entity),refKey(b.entity)))
  const diagnostics: Diagnostic[] = []
  const ignored = new Set(overrides)
  const conflicts = new Set<Decision>()
  function report(code: Diagnostic['code'], items: Decision[]) {
    const id = JSON.stringify([scope,code,refKey(items[0].entity),items.map(d => [d.ruleId,d.action])])
    const severity = code !== 'hidden-answer' && items.some(d => d.severity === 'hard') ? 'hard' : 'soft'
    diagnostics.push({id,code,decisions:items,severity,overridden:severity === 'soft' && ignored.has(id)})
    if (code === 'conflict') for (const d of items) conflicts.add(d)
  }

  const groups = new Map<string, Decision[]>()
  for (const d of decisions) {
    if (d.truth !== true) continue
    const a = d.action
    const target = 'questionId' in a ? ['question',a.questionId] :
      'categoryId' in a ? ['category',a.categoryId] : ['tag',a.tagKey]
    const key = JSON.stringify([refKey(d.entity),...target])
    const group = groups.get(key) ?? []
    group.push(d)
    groups.set(key,group)
  }
  for (const group of groups.values()) {
    const types = new Set(group.map(d => d.action.type))
    if ((types.has('hideQuestion') && (types.has('showQuestion') || types.has('require'))) ||
        (types.has('hideCategory') && types.has('showCategory'))) report('conflict',group)
    // An upper bound applies to each narrower signature or role it covers.
    const limits = new Map<string, number>()
    for (const {action:a} of group) {
      if (a.type !== 'cardinality' && a.type !== 'disallow') continue
      const key = JSON.stringify([a.signatureId,a.slotId])
      limits.set(key,Math.min(limits.get(key) ?? Infinity,a.type === 'cardinality' ? a.max : 0))
    }
    if (group.some(({action:a}) => {
      if (!('tagKey' in a) || a.type === 'disallow') return false
      const min = a.type === 'cardinality' ? a.min : 1
      return [[null,null],[a.signatureId,null],[a.signatureId,a.slotId]].some(path =>
        min > (limits.get(JSON.stringify(path)) ?? Infinity))
    })) report('conflict',group)
  }

  for (const d of decisions) {
    if (d.truth !== true) continue
    const a = d.action
    if (a.type === 'require' && status(d.entity,a.questionId) === 'unreviewed') report('required',[d])
    if (a.type === 'hideQuestion' && !conflicts.has(d) && status(d.entity,a.questionId) !== 'unreviewed')
      report('hidden-answer',[d])
    if (a.type === 'disallow' && count(d.entity,a)) report('disallowed',[d])
    if (a.type === 'cardinality') {
      const n = count(d.entity,a)
      if (n < a.min || n > a.max) report('cardinality',[d])
    }
  }
  const active = decisions.filter(d => d.truth === true && !conflicts.has(d))
  return {
    decisions, diagnostics, blocked: diagnostics.some(d => d.severity === 'hard'),
    // Prompt for prerequisites when visibility is undecided, even for default-hidden questions.
    unresolved: decisions.filter(d => phase(d) === 0 && (d.truth === 'unknown' || conflicts.has(d))),
    applicability: active.filter(d => phase(d) === 0),
    validation: active.filter(d => phase(d) === 1),
    proposals: active.filter(d => phase(d) === 2)
  }
}
