import type {Expression, Rule, RuleConfig} from './config'

export type Question = RuleConfig['questions'][number]

function visit(node:Expression, update:(id:string)=>string):Expression {
  if ('args' in node) return {...node,args:node.args.map(child=>visit(child,update))}
  if ('arg' in node) return {...node,arg:visit(node.arg,update)}
  if ('where' in node && node.where) return {...node,where:visit(node.where,update)}
  return 'questionId' in node ? {...node,questionId:update(node.questionId)} : node
}

function questionIds(rule:Rule) {
  const ids=new Set<string>()
  visit(rule.when,id=>{ids.add(id);return id})
  for(const action of rule.actions) if('questionId' in action) ids.add(action.questionId)
  return ids
}

export function questionReferences(config:RuleConfig,id:string) {
  return {
    profiles:config.profiles.filter(profile=>profile.questions.includes(id)),
    rules:config.rules.filter(rule=>questionIds(rule).has(id))
  }
}

export function replaceQuestionReferences(config:RuleConfig,original:string,replacement:string,
  profiles:ReadonlySet<string>,rules:ReadonlySet<string>) {
  if(original===replacement || !config.questions.some(q=>q.id===replacement && !q.archived))
    throw Error('Choose an active replacement question.')
  const replace=(id:string)=>id===original?replacement:id
  for(const profile of config.profiles) {
    if(profiles.has(profile.id) && profile.questions.includes(original) && profile.questions.includes(replacement))
      throw Error(`${profile.label} already includes the replacement question.`)
  }
  for(const profile of config.profiles) if(profiles.has(profile.id)) profile.questions=profile.questions.map(replace)
  for(const rule of config.rules) if(rules.has(rule.id)) {
    rule.when=visit(rule.when,replace)
    rule.actions=rule.actions.map(action=>'questionId' in action?{...action,questionId:replace(action.questionId)}:action)
  }
}
