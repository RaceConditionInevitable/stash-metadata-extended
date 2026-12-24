import { z } from 'zod'
import { links, type Category } from '../taxonomy'
import type { Definition, EntityType } from '../model'
import {normalizeGender} from '../gender'

const id = z.string().max(512).regex(/\S/)
const context = z.enum(['scene','character','appearance','performer','song_usage','recording'])
export type Scope = z.infer<typeof context>
const comparison = z.enum(['eq','lt','lte','gt','gte'])
const tag = { tagKey: id, signatureId: id.optional(), slotId: id.optional() }
export type TagFilter = z.infer<z.ZodObject<typeof tag>>
const category = {categoryId:id, includeDescendants:z.boolean().optional(), includeLinked:z.boolean().optional()}
const categoryCount = {...category,countBy:z.enum(['tags','assignments']).optional()}
export type CategoryFilter = z.infer<z.ZodObject<typeof categoryCount>>
export type CountFilter = TagFilter|CategoryFilter
export function categorySubjectTypes(scope:EntityType,includeLinked?:boolean):EntityType[] {
  if(includeLinked===false) return [scope]
  if(scope==='performer') return ['performer','character','appearance']
  if(scope==='character') return ['character','appearance']
  return [scope]
}
const target = { target: id.default('current') }
const atom = z.discriminatedUnion('op', [
  z.strictObject({op:z.literal('always')}),
  z.strictObject({op:z.enum(['hasCategory','explicitAbsentCategory']),...target,...category}),
  z.strictObject({op:z.literal('categoryCount'),...target,...categoryCount,comparison,value:z.int().nonnegative()}),
  z.strictObject({ op: z.enum(['hasTag','explicitAbsent']), ...target, ...tag }),
  z.strictObject({ op: z.literal('reviewed'), ...target, questionId: id,
    status: z.enum(['answered','reviewed-unknown','unreviewed','not-applicable']).optional() }),
  z.strictObject({ op: z.literal('equals'), ...target,
    field: z.enum(['gender','identityStatus','id','characterId','performerId','recordingId','version']), value: id }),
  z.strictObject({ op: z.literal('compare'), ...target,
    field: z.enum(['durationSeconds','pitch','speed','sourceOffset']), comparison, value: z.number() })
])
const collection = {
  entityType: z.enum(['character','appearance','song_usage']),
  as: id.optional(), of: id.optional()
}
const count = z.strictObject({ op: z.literal('count'), ...collection, comparison, value: z.int().nonnegative() })
const exists = z.strictObject({ op: z.literal('exists'), ...collection })
export type Expression = z.infer<typeof atom>
  | { op: 'all'|'any', args: Expression[] }
  | { op: 'not', arg: Expression }
  | ((z.infer<typeof count> | z.infer<typeof exists>) & { where?: Expression })

const expression: z.ZodType<Expression> = z.lazy(() => z.discriminatedUnion('op', [
  ...atom.options,
  z.strictObject({ op: z.enum(['all','any']), args: z.array(expression).min(1) }),
  z.strictObject({ op: z.literal('not'), arg: expression }),
  count.extend({ where: expression.optional() }),
  exists.extend({ where: expression.optional() })
]))

const action = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['showQuestion','hideQuestion','require','completeness']), questionId: id }),
  z.strictObject({ type: z.enum(['showCategory','hideCategory']), categoryId: id }),
  z.strictObject({ type: z.enum(['suggestTag','default','disallow']), ...tag }),
  z.strictObject({ type: z.enum(['derive','suggestAssignment']), tagKey: id, signatureId: id, slotId: id }),
  z.strictObject({ type: z.literal('cardinality'), ...tag, min: z.int().nonnegative(), max: z.int().nonnegative() }),
  z.strictObject({type:z.enum(['disallowCategory','suggestCategory']),...category}),
  z.strictObject({type:z.literal('categoryCardinality'),...categoryCount,min:z.int().nonnegative(),max:z.int().nonnegative()})
])
export type Action = z.infer<typeof action>
export const ruleSchema = z.strictObject({
  schema_version: z.literal(1), note: z.string().optional(), revision: z.int().nonnegative().default(0),
  profiles: z.array(z.strictObject({ id, label: id, questions: z.array(id).min(1), ruleIds: z.array(id).optional() })).default([]),
  questions: z.array(z.strictObject({
    id, name:id.optional(), label: id.optional(), archived: z.boolean().optional(), context, kind: z.enum(['roster','tag-selection','relationship-editor','song-usages','review']),
    categoryId: id.optional(), includeDescendants: z.boolean().default(false),
    tagKeys: z.array(id).default([]), closedWorld: z.boolean().default(false),
    defaultVisible: z.boolean().default(true), availableFrom: z.literal('M11').optional()
  })),
  rules: z.array(z.strictObject({
    id, label: id.optional(), activation: z.enum(['ground','profile']).optional(), enabled:z.boolean().optional(), context, priority: z.int().default(0), severity: z.enum(['hard','soft']),
    when: expression, actions: z.array(action).min(1)
  })).max(256)
})
export type RuleConfig = z.infer<typeof ruleSchema>
export type Rule = z.infer<typeof ruleSchema>['rules'][number]
// Configurations saved before activation was introduced remain library-wide.
export function isGroundRule(rule:Rule) {
  return rule.activation !== 'profile'
}
export function activeRules(config:RuleConfig,profileId?:string) {
  const members=new Set(config.profiles.find(p=>p.id===profileId)?.ruleIds??[])
  return config.rules.filter(rule=>rule.enabled!==false && (isGroundRule(rule)||members.has(rule.id)))
}
export type RuleCategory = Pick<Category, 'id'|'primary'|'secondary'>
export function categoryTagKeys(filter:Pick<CategoryFilter,'categoryId'|'includeDescendants'>,definitions:Definition[],categories:RuleCategory[]) {
  const selected=new Set([filter.categoryId])
  if(filter.includeDescendants!==false) {
    const children=new Map<string,string[]>()
    for(const c of categories) for(const parent of links(c)) {
      const rows=children.get(parent)??[]
      rows.push(c.id);children.set(parent,rows)
    }
    for(const parent of selected) for(const child of children.get(parent)??[]) selected.add(child)
  }
  return new Set(definitions.filter(d=>[d.primaryCategoryId,...d.secondaryCategoryIds].some(c=>selected.has(c))).map(d=>d.key))
}

function check(ok: unknown, detail: string): asserts ok {
  if (!ok) throw new Error('Invalid rule configuration: ' + detail)
}

// Check depth and size before recursive parsing, including cyclic non-JSON input.
function bounded(input: unknown) {
  let remaining = 12000
  function visit(value: unknown, depth: number) {
    check(depth <= 32 && --remaining >= 0, 'size or depth limit')
    if (value && typeof value === 'object') {
      for (const key of Object.keys(value)) visit(Reflect.get(value, key), depth + 1)
    }
  }
  visit(input, 0)
}

function index<T>(items: T[], key: (item: T) => string) {
  const result = new Map(items.map(item => [key(item), item]))
  check(result.size === items.length, 'duplicate ID')
  return result
}

const fields: Record<string, EntityType[]> = {
  gender: ['character'], identityStatus: ['character','song_usage'], characterId: ['appearance'],
  performerId: ['character'], recordingId: ['song_usage'], version: ['recording'],
  durationSeconds: ['scene'], pitch: ['song_usage'], speed: ['song_usage'], sourceOffset: ['song_usage']
}

export function parseRules(input: unknown, definitions: Definition[], categories: RuleCategory[]) {
  bounded(input)
  const config = ruleSchema.parse(input)
  const tags = index(definitions, d => d.key)
  const tree = index(categories, c => c.id)
  const questions = index(config.questions, q => q.id)
  const rules = index(config.rules, r => r.id)
  index(config.profiles, p => p.id)
  for (const profile of config.profiles) {
    index(profile.questions, q => q)
    index(profile.ruleIds??[], key => key)
    for (const key of profile.ruleIds??[]) check(rules.get(key)?.activation==='profile', 'profile rule reference ' + key)
    for (const key of profile.questions) check(questions.has(key) && !questions.get(key)?.archived, key)
  }
  const children = new Map(categories.map(c => [c.id, new Set<string>()]))
  const pending = new Map<string, number>()
  const queue: string[] = []
  for (const c of categories) {
    const parents = links(c)
    index(parents, key => key)
    pending.set(c.id, parents.length)
    if (!parents.length) queue.push(c.id)
    for (const parent of parents) {
      check(tree.has(parent), parent)
      children.get(parent)!.add(c.id)
    }
  }
  for (const parent of queue) {
    for (const child of children.get(parent)!) {
      const remaining = pending.get(child)! - 1
      pending.set(child,remaining)
      if (!remaining) queue.push(child)
    }
  }
  check(queue.length === categories.length, 'category cycle')
  for (const kind of ['roster','song-usages']) {
    check(config.questions.filter(q => q.kind === kind).length <= 1, 'ambiguous ' + kind)
  }
  for (const q of questions.values()) {
    if(q.archived) continue
    index(q.tagKeys, key => key)
    for (const key of q.tagKeys) {
      check(tags.has(key), key)
      if (q.kind === 'tag-selection') validateTag({tagKey:key},q.context)
    }
    if (q.categoryId) {
      const category = q.categoryId
      check(tree.has(category), category)
      const selected = new Set([category])
      if (q.includeDescendants) {
        for (const parent of selected) for (const child of children.get(parent)!) selected.add(child)
      }
      const keys = new Set(q.tagKeys)
      for (const d of definitions) {
        if ([d.primaryCategoryId,...d.secondaryCategoryIds].some(c =>
          selected.has(c))) keys.add(d.key)
      }
      q.tagKeys = [...keys]
    }
    check(!q.includeDescendants || q.categoryId, q.id)
    check(q.kind !== 'tag-selection' || q.categoryId || q.tagKeys.length, q.id)
    check(!q.closedWorld || q.kind === 'tag-selection', q.id)
    if (q.kind === 'roster' || q.kind === 'song-usages') check(q.context === 'scene', q.id)
  }
  function validateTag(ref: TagFilter, scope: Scope) {
    const def = tags.get(ref.tagKey)
    check(def, ref.tagKey)
    check(!ref.slotId || ref.signatureId, 'slot needs signature')
    check(def.signatures.some(s => (!ref.signatureId || s.id === ref.signatureId)
      && s.slots.some(slot => (!ref.slotId || slot.id === ref.slotId) && slot.allowedTypes.includes(scope))),
    'signature or slot for ' + ref.tagKey)
  }

  function validateCategory(ref:CategoryFilter, scope:Scope) {
    check(tree.has(ref.categoryId),ref.categoryId)
    check(!ref.includeLinked || scope==='performer' || scope==='character','linked category scope requires a performer or character')
  }
  const dependenciesByRule = new Map<string,Map<string, Set<string>>>()
  for (const rule of config.rules) {
    const reads = new Set<string>()
    const dependencies = new Map<string,Set<string>>()
    dependenciesByRule.set(rule.id,dependencies)
    function walk(node: Expression, env: Map<string, Scope>) {
      if(node.op==='always') return
      if ('args' in node) return node.args.forEach(child => walk(child, env))
      if ('arg' in node) { walk(node.arg, env); return }
      if ('entityType' in node) {
        if (node.of) check(node.entityType === 'appearance' && env.get(node.of) === 'character', node.of)
        const inner = new Map(env)
        if (node.as) {
          check(!env.has(node.as), 'shadowed variable ' + node.as)
          inner.set(node.as, node.entityType)
        }
        if (node.where) walk(node.where, inner)
        return
      }
      const scope = env.get(node.target)
      check(scope, 'unbound ' + node.target)
      if ('tagKey' in node) {
        validateTag(node, scope)
        reads.add(node.tagKey)
      } else if ('categoryId' in node) {
        validateCategory(node,scope)
        for(const key of categoryTagKeys(node,definitions,categories)) reads.add(key)
      } else if ('questionId' in node) check(questions.get(node.questionId)?.context === scope && !questions.get(node.questionId)?.archived, node.questionId)
      else {
        check(node.field === 'id' || fields[node.field].includes(scope), node.field)
        if(node.op==='equals'&&node.field==='gender') check(normalizeGender(node.value),'gender value')
      }
    }
    walk(rule.when, new Map([['current',rule.context],['scene','scene']]))
    for (const a of rule.actions) {
      if ('questionId' in a) check(questions.get(a.questionId)?.context === rule.context && !questions.get(a.questionId)?.archived, a.questionId)
      else if ('categoryId' in a) validateCategory(a,rule.context)
      else validateTag(a, rule.context)
      if (a.type === 'cardinality'||a.type==='categoryCardinality') check(a.min <= a.max, rule.id)
      if (a.type === 'derive') {
        const edges = dependencies.get(a.tagKey) ?? new Set()
        for (const key of reads) edges.add(key)
        dependencies.set(a.tagKey, edges)
      }
    }
  }
  function checkCycles(selected:Rule[]) {
    const dependencies=new Map<string,Set<string>>()
    for(const rule of selected) for(const [key,reads] of dependenciesByRule.get(rule.id)??[]) {
      const edges=dependencies.get(key)??new Set<string>()
      for(const read of reads) edges.add(read)
      dependencies.set(key,edges)
    }
    const active = new Set<string>()
    function visit(key: string) {
      check(!active.has(key), 'derivation cycle ' + key)
      active.add(key)
      for (const read of dependencies.get(key) ?? []) visit(read)
      active.delete(key)
      dependencies.delete(key)
    }
    for (const key of dependencies.keys()) visit(key)
  }
  checkCycles(activeRules(config))
  for(const profile of config.profiles) checkCycles(activeRules(config,profile.id))
  for(const rule of config.rules) if(rule.enabled===false || !isGroundRule(rule)) checkCycles([rule])
  return config
}
