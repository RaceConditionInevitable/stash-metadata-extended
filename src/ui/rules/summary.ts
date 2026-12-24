import type {Action, Expression, Rule, RuleConfig} from '../../core/rules/config'
import type {ruleLibrary} from '../../adapters/stash/rules'
import {prompts} from '../../core/questionnaire'

type References = Awaited<ReturnType<typeof ruleLibrary>>

const comparisons={eq:'=',lt:'<',lte:'≤',gt:'>',gte:'≥'}
const actions:Record<Action['type'],string>={
  showQuestion:'show question',hideQuestion:'hide question',require:'require review of',completeness:'count review of',
  showCategory:'show category',hideCategory:'hide category',suggestTag:'suggest tag',default:'suggest default',
  disallow:'disallow tag',derive:'propose derived assignment',suggestAssignment:'suggest assignment',
  cardinality:'limit tag count for',categoryCardinality:'limit category count for',disallowCategory:'disallow category tags from',suggestCategory:'suggest tags from'
}

function reference(node:{questionId:string}|{categoryId:string}|{tagKey:string},config:RuleConfig,library:References) {
  if('questionId' in node){
    const question=config.questions.find(q=>q.id===node.questionId)
    return question?.name??question?.label??prompts[node.questionId as keyof typeof prompts]??node.questionId
  }
  if('categoryId' in node) return library.categories.find(c=>c.id===node.categoryId)?.label??(node.categoryId||'select a category')
  return library.definitions.find(d=>d.key===node.tagKey)?.displayName??(node.tagKey||'select a tag')
}

export function ruleActionSummary(action:Action,config:RuleConfig,library:References){
  return actions[action.type]+' “'+reference(action,config,library)+'”'+('min' in action?' ('+action.min+'–'+action.max+')':'')
}

export function ruleSummary(rule:Rule,config:RuleConfig,library:References) {
  function condition(node:Expression):string {
    if(node.op==='always') return 'always'
    if('args' in node) return '('+node.args.map(condition).join(node.op==='all'?' and ':' or ')+')'
    if('arg' in node) return 'not '+condition(node.arg)
    if('entityType' in node) {
      const subject=node.entityType.replaceAll('_',' ')+'s'+(node.of?' of '+node.of:'')+(node.where?' matching '+condition(node.where):'')
      return node.op==='exists'?'any '+subject+' exist':'count of '+subject+' '+comparisons[node.comparison]+' '+node.value
    }
    if(node.op==='equals'||node.op==='compare') return node.target+' '+node.field+' '+(node.op==='equals'?'=':comparisons[node.comparison])+' '+node.value
    if(node.op==='reviewed') return node.target+' reviewed “'+reference(node,config,library)+'”'+(node.status?' as '+node.status:'')
    if(node.op==='categoryCount') return node.target+' count in “'+reference(node,config,library)+'” '+comparisons[node.comparison]+' '+node.value
    return node.target+
      (node.op==='hasTag'||node.op==='hasCategory'?' has “':' explicitly excludes “')+reference(node,config,library)+'”'
  }
  const then=rule.actions.map(action=>ruleActionSummary(action,config,library)).join('; ')
  return (rule.when.op==='always'?'Always: ':'If '+condition(rule.when)+', then ')+then+'.'
}
