import type {Diagnostic} from '../../core/rules/resolve'
import type {RuleConfig} from '../../core/rules/config'

export function diagnosticText(d:Diagnostic,config:RuleConfig,categories:{id:string,label?:string}[]) {
  const first=d.decisions[0]
  const names=d.decisions.map(item=>config.rules.find(r=>r.id===item.ruleId)?.label??item.ruleId).join(', ')
  let message=d.severity+' · '+d.code+' · '+names+' · '+first.entity.type+' #'+first.entity.id
  const action=first.action
  if(action.type==='categoryCardinality'&&d.observed!==undefined) {
    const category=categories.find(c=>c.id===action.categoryId)?.label??action.categoryId
    message+=' · '+category+': '+d.observed+' '+(action.countBy==='assignments'?'assignments':'distinct tags')+' (allowed '+action.min+'–'+action.max+')'
  }
  return message
}
