import {nativeImage} from './artwork'
import {adapter} from './probe'
import {stashTransport,taxonomyRepository} from './taxonomy'
import {builtInConfig,compatibleQuestions,withSoundtrackQuestion} from '../../core/questionnaire'
import {parseRules,ruleSchema,type RuleConfig,type Expression} from '../../core/rules/config'

export async function readRules(signal?:AbortSignal):Promise<RuleConfig> {
  const api=adapter(stashTransport(signal))
  const result=(await api('Operation',{plugin:'smx',args:{mode:'rules.read'}})).runPluginOperation
  return result && typeof result==='object' && 'builtin' in result?structuredClone(builtInConfig):withSoundtrackQuestion(ruleSchema.parse(result))
}

export async function ruleLibrary(paths:ReadonlySet<string>,signal?:AbortSignal) {
  const library=await taxonomyRepository(stashTransport(signal),paths).read()
  if(library.registry.pending) throw Error('Finish the pending taxonomy operation first.')
  const definitions=library.tags.flatMap(t=>t.extension?[{
    key:'native:'+t.id,displayName:t.name,revision:t.extension.definitionRevision,
    primaryCategoryId:t.extension.primary??'uncategorized',secondaryCategoryIds:t.extension.secondary,
    nativeParentKey:null,signatures:t.extension.signatures
  }]:[])
  return {definitions,categories:library.categories,artwork:library.tags.flatMap(t=>t.extension?[{key:'native:'+t.id,native:nativeImage(t),artwork:t.extension.artwork??t.extension.catalogKey}]:[])}
}

export async function saveRules(before:RuleConfig,draft:RuleConfig,paths:ReadonlySet<string>,signal?:AbortSignal) {
  const library=await ruleLibrary(paths,signal)
  const current=await readRules(signal)
  if(current.revision!==before.revision) throw Error('Configuration changed. Reload and review.')
  const next=ruleSchema.parse({...draft,revision:before.revision+1})
  compatibleQuestions(current,next)
  parseRules(next,library.definitions,library.categories)
  const api=adapter(stashTransport(signal))
  const result=(await api('Operation',{plugin:'smx',args:{mode:'rules.commit',document:JSON.stringify(next)}})).runPluginOperation
  if(result && typeof result==='object' && 'conflict' in result) throw Error('Configuration changed. Reload and review.')
  const saved=ruleSchema.parse(result)
  if(JSON.stringify(saved)!==JSON.stringify(next)) throw Error('Configuration write could not be verified. Reload and compare.')
  return saved
}

// Older scenes can retain a catalog path for a native tag. Resolve only through
// the scene's verified mapping, preserving the original configuration IDs.
export function rulesForScene(config:RuleConfig,mappings:{key:string,tagId:string}[]):RuleConfig {
  const keys=new Map(mappings.map(m=>['native:'+m.tagId,m.key]))
  const key=(value:string)=>keys.get(value)??value
  const visit=(node:Expression):Expression=>{
    if('args' in node) return {...node,args:node.args.map(visit)}
    if('arg' in node) return {...node,arg:visit(node.arg)}
    if('entityType' in node) return {...node,where:node.where?visit(node.where):undefined}
    return 'tagKey' in node?{...node,tagKey:key(node.tagKey)}:node
  }
  return {...config,questions:config.questions.map(q=>({...q,tagKeys:q.tagKeys.map(key)})),
    rules:config.rules.map(r=>({...r,when:visit(r.when),actions:r.actions.map(a=>'tagKey' in a?{...a,tagKey:key(a.tagKey)}:a)}))}
}
