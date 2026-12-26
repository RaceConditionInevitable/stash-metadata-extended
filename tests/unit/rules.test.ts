// @vitest-environment node
import { expect, test } from 'vitest'
import catalog from '../../catalog/tag-definitions.seed.json'
import tree from '../../catalog/categories.seed.json'
import extra from '../../fixtures/tag-definitions.json'
import registry from '../../fixtures/registry-example.json'
import fixture from '../../fixtures/scene-example.json'
import config from '../../fixtures/rules-and-profiles.json'
import { sceneSchema, contextSchema } from '../../src/core/model'
import { evaluateRules } from '../../src/core/rules/evaluate'
import { parseRules, type RuleCategory } from '../../src/core/rules/config'

const context = contextSchema.parse({
  instanceId:'local-test', sceneId:fixture.sceneId, fileId:fixture.fileId,
  durationSeconds:120, performerIds:['performer-a','performer-b'], registry,
  performerGenders:{'performer-a':'MALE','performer-b':'FEMALE'},
  definitions:{ schema_version:1, definitions:[...catalog.definitions,...extra.definitions] }
})
const categories: RuleCategory[] = tree.categories.map(c => ({id:c.id,primary:c.primaryParentId,secondary:c.secondaryParentIds}))
const parse = (input:unknown) => parseRules(input,context.definitions.definitions,categories)
const scene = () => sceneSchema.parse(fixture)
const glasses = config.rules[0].when
const yes = {op:'compare',field:'durationSeconds',comparison:'gte',value:120}
const no = { ...yes, value:121 }
const unknown = {op:'hasTag',tagKey:'music/electronic-dance/industrial-techno.svg',target:'scene'}
const show = {type:'showQuestion',questionId:'relationships'}
const hide = {...show,type:'hideQuestion'}
const rule = (when:unknown,actions:unknown[]=[show],context='scene',id='rule') =>
  ({id,context,actions,when,severity:'hard'})
const run = (rules:unknown[],doc=scene(),overrides:string[]=[]) =>
  evaluateRules({...config,rules},doc,context,categories,overrides)
const truth = (when:unknown, doc=scene()) => run([rule(when)],doc).decisions[0].truth
const negate = (arg:unknown) => ({op:'not',arg})
const root = {type:'scene' as const,id:fixture.sceneId}

test('disabled rules retain memberships and only run in a deliberate preview',()=>{
  const profile=config.profiles[0].id
  const disabled={...rule(yes),activation:'profile',enabled:false}
  const input={...config,profiles:[{...config.profiles[0],ruleIds:[disabled.id]}],rules:[disabled]}
  expect(parse(input).profiles[0].ruleIds).toEqual([disabled.id])
  expect(evaluateRules(input,scene(),context,categories,[],profile).decisions).toEqual([])
  expect(evaluateRules(input,scene(),context,categories,[],undefined,disabled.id).decisions.map(d=>d.truth)).toEqual([true])
  expect(evaluateRules({...input,rules:[{...disabled,enabled:undefined}]},scene(),context,categories,[],profile).decisions.map(d=>d.truth)).toEqual([true])
})

test('existing fixture profiles and rules resolve against the catalog and exact wearer role',()=>{
  const parsed = parse(config)
  expect(parsed.profiles).toEqual(config.profiles)
  expect(parsed.questions.find(q=>q.id==='scene-music')?.tagKeys).toContain(unknown.tagKey)
  const result = evaluateRules(config,fixture,context,categories)
  expect(result.applicability.map(d=>d.entity.id)).toEqual(['app-a1',root.id])
  expect(result.decisions.map(d=>d.truth)).toEqual([true,'unknown','unknown','unknown',true])
})

test('three-valued boolean tables and missing evidence under negation',()=>{
  const doc = scene()
  doc.assignments.find(a=>a.tagKey===unknown.tagKey)!.status='draft'
  for (const [op,table] of [
    ['all',[true,false,'unknown',false,false,false,'unknown',false,'unknown']],
    ['any',[true,true,true,true,false,'unknown',true,'unknown','unknown']]
  ] as const) {
    const values = [yes,no,unknown]
    const results = values.flatMap(a=>values.map(b=>truth({op,args:[a,b]},doc)))
    expect(results).toEqual(table)
  }
  expect([yes,no,unknown].map(a=>truth(negate(a),doc))).toEqual([false,true,'unknown'])
})

test('explicit exclusions, closed-world none and review status remain distinct',()=>{
  const doc = scene()
  const entity = doc.reviewStates[0].entity
  const read = (when:unknown,closedWorld=false) => evaluateRules({...config,
    questions:config.questions.map(q=>({...q,closedWorld:q.id==='eyewear' && closedWorld})),
    rules:[rule(when,config.rules[0].actions,'appearance')]
  },doc,context,categories).decisions.find(d=>d.entity.id===entity.id)!.truth
  for (const status of ['reviewed-unknown','not-applicable','unreviewed'] as const) {
    doc.reviewStates[0]={entity,questionId:'eyewear',status}
    expect(read({op:'reviewed',questionId:'eyewear',status})).toBe(true)
    expect(read(negate(glasses),true)).toBe('unknown')
  }
  doc.reviewStates[0]={entity,questionId:'eyewear',status:'answered',explicitNone:true,excludedTagKeys:[]}
  expect(read(glasses)).toBe('unknown')
  expect(read(glasses,true)).toBe(false)
  doc.reviewStates[0].excludedTagKeys.push('fixture/glasses')
  expect(read({...glasses,op:'explicitAbsent'})).toBe(true)
  expect(read(negate(glasses))).toBe(true)
})

test('gender absence requires a complete roster and known evidence for every character',()=>{
  const doc = scene()
  const live={...context,performerGenders:{...context.performerGenders,'performer-a':'MALE'}}
  const where = {op:'equals',field:'gender',target:'person',value:'male'}
  const absent = negate({op:'exists',entityType:'character',as:'person',where})
  const evaluate=(when:unknown)=>evaluateRules({...config,rules:[rule(when,[hide])]},doc,live,categories)
  const check = () => evaluate(absent)
  expect(check().decisions[0].truth).toBe(false)
  live.performerGenders['performer-a']='FEMALE'
  doc.reviewStates.push({entity:root,questionId:'roster',status:'answered',explicitNone:false,excludedTagKeys:[]})
  expect(check().decisions[0].truth).toBe('unknown')
  expect(check().applicability).toEqual([])
  const count = {op:'count',entityType:'character',as:'person',where,comparison:'eq',value:0}
  expect(evaluate(count).decisions[0].truth).toBe('unknown')
  doc.characters[2].gender='female'
  expect(check().applicability).toHaveLength(1)
  expect(evaluate({...count,where:undefined,value:3}).decisions[0].truth).toBe(true)
  doc.reviewStates.pop()
  expect(check().decisions[0].truth).toBe('unknown')
})

test('nested appearance bindings stay with their character, linked contexts exclude unrelated records',()=>{
  const doc = scene()
  doc.reviewStates.push({entity:root,questionId:'roster',status:'answered',explicitNone:false,excludedTagKeys:[]})
  const where = {op:'exists',entityType:'appearance',of:'c',as:'a',
    where:{op:'equals',field:'id',target:'a',value:'app-a2'}}
  const match = (value:string) => truth({op:'exists',entityType:'character',as:'c',
    where:{op:'all',args:[{op:'equals',target:'c',field:'id',value},where]}},doc)
  expect(match('char-a')).toBe(true)
  expect(match('char-b')).toBe(false)
  expect(truth({op:'exists',entityType:'song_usage',as:'u',
    where:{op:'equals',target:'u',field:'identityStatus',value:'unknown'}})).toBe(true)
  const category = [{type:'showCategory',categoryId:'music'}]
  const result = run(['performer','recording','song_usage'].map(scope=>
    rule({...yes,target:'scene'},category,scope,scope)))
  expect(result.applicability.map(d=>d.entity.id)).toEqual(['performer-a','performer-b','rec-1','usage-1','usage-2'])
})

test('phases, priority, scoped soft overrides and hard violations',()=>{
  const required = rule(yes,[{type:'require',questionId:'relationships'}],'scene','required')
  const soft = {...rule(yes,[{type:'disallow',tagKey:unknown.tagKey}]),severity:'soft',priority:10}
  const rules = [required,soft,rule(yes,[{type:'default',tagKey:unknown.tagKey},show],'scene','default')]
  const result = run(rules)
  expect(result.decisions.map(d=>d.action.type)).toEqual(['showQuestion','disallow','require','default'])
  expect(result.diagnostics.map(d=>d.code)).toEqual(['conflict','disallowed','required'])
  expect(result.proposals).toEqual([])
  const reviewed = run(rules.reverse(),scene(),result.diagnostics.map(d=>d.id))
  expect(reviewed.blocked).toBe(true)
  expect(reviewed.diagnostics.map(d=>d.overridden)).toEqual([false,true,false])
  expect(run([soft]).blocked).toBe(false)
})

test('conflicts never pick a winner and hiding retains answers for review',()=>{
  const doc = scene()
  doc.reviewStates.push({entity:root,questionId:'relationships',status:'reviewed-unknown'})
  const before = structuredClone(doc)
  const result = run([rule(yes,[hide])],doc)
  expect(result.diagnostics[0].code).toBe('hidden-answer')
  expect(result.blocked).toBe(false)
  const conflict = run([rule(yes,[hide,show])],doc)
  expect(conflict.blocked).toBe(true)
  expect(conflict.applicability).toEqual([])
  expect(doc).toEqual(before)
})

const round = {type:'derive',tagKey:'fixture/round-glasses',signatureId:'appearance',slotId:'target'}
test('derivations are proposals only, validation counts confirmed facts per entity',()=>{
  const doc = scene()
  const before = structuredClone(doc)
  const result = run([rule(glasses,[round,{...round,type:'suggestAssignment'},
    {type:'suggestTag',tagKey:round.tagKey},{type:'cardinality',tagKey:round.tagKey,min:1,max:2},
    {type:'completeness',questionId:'eyewear'}],'appearance')],doc)
  expect(result.proposals).toHaveLength(3)
  expect(result.diagnostics.map(d=>d.code)).toEqual(['cardinality'])
  expect(result.blocked).toBe(true)
  expect(doc).toEqual(before)
})

test('rejects invalid references, non-declarative input, cycles and invalid bounds before evaluation',()=>{
  for (const invalid of [
    rule({op:'eval',code:'return true'}),rule({...yes,field:'notes'}),rule({...yes,target:'missing'}),
    rule({...yes,script:'x'}),rule({...unknown,tagKey:'missing'}),rule({...glasses,slotId:'wrong'},config.rules[0].actions,'appearance'),
    rule(no,[{...show,questionId:'missing'}]),rule(no,[{type:'showCategory',categoryId:'missing'}]),
    rule(no,[{type:'cardinality',tagKey:unknown.tagKey,min:2,max:1}]),
    rule({op:'exists',as:'current',entityType:'appearance'}),
    rule({...glasses,signatureId:'wrong'},config.rules[0].actions,'appearance')
  ]) expect(()=>parse({...config,rules:[invalid]})).toThrow()
  const reverse = rule({op:'hasTag',tagKey:round.tagKey},[
    {type:'derive',tagKey:glasses.tagKey,signatureId:'wearer',slotId:'wearer'}
  ],'appearance','reverse')
  expect(()=>parse({...config,rules:[rule(glasses,[round],'appearance'),reverse]})).toThrow(/cycle/)
  expect(()=>parse({...config,profiles:[{id:'p',label:'P',questions:['missing']}]})).toThrow()
  expect(()=>parse({...config,rules:[rule(no),rule(yes)]})).toThrow(/duplicate/)
})

test('rejects oversized trees and stops combinatorial quantification',()=>{
  let deep:unknown = yes
  for(let i=0;i<50;i++) deep=negate(deep)
  expect(()=>truth(deep)).toThrow(/limit/)
  expect(()=>truth({op:'all',args:Array(4000).fill(yes)})).toThrow(/limit/)
  let wide:unknown = yes
  for(let i=0;i<9;i++) wide={op:'count',entityType:'appearance',comparison:'gte',value:1,where:wide}
  expect(()=>truth(wide)).toThrow(/evaluation limit/)
})

test('unknown show conditions request prerequisite review and contradictory evidence blocks save',()=>{
  const doc = scene()
  const evaluate = () => evaluateRules(config,doc,context,categories)
  expect(evaluate().unresolved.map(d=>d.entity.id)).toEqual(['app-a2','app-b1','app-u1'])
  const entity = {type:'appearance' as const,id:'app-a1'}
  doc.reviewStates.push({entity,questionId:'eyewear',status:'answered',explicitNone:false,
    excludedTagKeys:['fixture/glasses']})
  const result = evaluate()
  expect(result.evidenceConflicts).toEqual([{entity,tagKey:'fixture/glasses'}])
  expect(result.blocked).toBe(true)
  expect(result.decisions[0].truth).toBe('unknown')
})

test('only an answered empty roster establishes zero characters',()=>{
  const doc = scene()
  doc.characters=[]
  doc.appearances=[]
  doc.assignments=[]
  doc.reviewStates=[]
  const empty = {op:'count',entityType:'character',comparison:'eq',value:0}
  expect(truth(empty,doc)).toBe('unknown')
  doc.reviewStates.push({entity:root,questionId:'roster',status:'answered',explicitNone:true,excludedTagKeys:[]})
  expect(truth(empty,doc)).toBe(true)
  expect(truth(config.rules[1].when,doc)).toBe(false)
})

test('cardinality contradictions block even when the lower bound is scoped more narrowly',()=>{
  const bounds = {type:'cardinality',tagKey:'fixture/glasses',min:0,max:0}
  const narrower = {...bounds,signatureId:'wearer',slotId:'wearer',min:1,max:2}
  const result = run([rule(glasses,[bounds,narrower],'appearance')])
  expect(result.diagnostics.map(d=>d.code)).toEqual(['conflict','cardinality'])
  expect(result.blocked).toBe(true)
})

test('secondary category paths expand once and category cycles fail',()=>{
  const data = structuredClone(categories)
  const leaf = data.find(c=>c.id==='characters/appearance/accessories')!
  const parent = data.find(c=>c.id==='characters/appearance/head')!
  const input = {...config,questions:[{id:'q',kind:'tag-selection',context:'appearance',
    categoryId:parent.id,includeDescendants:true}] ,rules:[],profiles:[]}
  leaf.secondary.push(parent.id)
  const read = () => parseRules(input,context.definitions.definitions,data)
  expect(read().questions[0].tagKeys.filter(key=>key==='fixture/glasses')).toHaveLength(1)
  parent.secondary.push(leaf.id)
  expect(read).toThrow(/cycle/)
})

test('ground rules apply independently of profile membership and profile rules are scoped',()=>{
  const parsed=parse(config)
  const ground={...rule(yes,[show],'scene','ground'),activation:'ground'}
  const guidance={...rule(yes,[hide],'scene','guidance'),activation:'profile'}
  const profiles=parsed.profiles.map((p,i)=>({...p,ruleIds:i===0?['guidance']:[]}))
  const input={...config,profiles,rules:[ground,guidance]}
  const evaluate=(profile?:string)=>evaluateRules(input,scene(),context,categories,[],profile)
  expect(evaluate().decisions.map(d=>d.ruleId)).toEqual(['ground'])
  expect(evaluate(profiles[0].id).decisions.map(d=>d.ruleId).sort()).toEqual(['ground','guidance'])
  expect(evaluate(profiles[0].id).blocked).toBe(true)
  expect(evaluate(profiles[1].id).decisions.map(d=>d.ruleId)).toEqual(['ground'])
  expect(evaluate(profiles[1].id).blocked).toBe(false)
  expect(()=>parse({...input,profiles:[{...profiles[0],ruleIds:['ground']}]})).toThrow(/profile rule reference/)
  expect(()=>parse({...input,profiles:[{...profiles[0],ruleIds:['missing']}]})).toThrow(/profile rule reference/)
})

test('gender comparisons use native gender for identified characters and accept local labels for unidentified ones',()=>{
  const doc=scene()
  doc.characters[0].gender='MALE'
  doc.characters[2].gender='non-binary'
  const live={...context,performerGenders:{'performer-a':'TRANSGENDER_MALE' as string|null,'performer-b':'FEMALE'}}
  const truthFor=(value:string)=>evaluateRules({...config,rules:[rule({op:'exists',entityType:'character',as:'c',
    where:{op:'equals',field:'gender',target:'c',value}})]},doc,live,categories).decisions[0].truth
  expect(truthFor('TRANSGENDER_MALE')).toBe(true)
  expect(truthFor('NON_BINARY')).toBe(true)
  live.performerGenders['performer-a']=null
  expect(truthFor('MALE')).toBe('unknown')
  expect(()=>truthFor('1')).toThrow(/gender value/)
})
