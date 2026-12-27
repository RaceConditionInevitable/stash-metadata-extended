import type {questionnaire} from './questionnaire'

export type Completeness = {total:number, reviewed:number, unknown:number, unanswered:number, notApplicable:number}
export const emptyCompleteness = ():Completeness => ({total:0,reviewed:0,unknown:0,unanswered:0,notApplicable:0})
export function summarize(plan:ReturnType<typeof questionnaire>) {
  if(!plan.valid || plan.limit || plan.conflicts.length || plan.result?.evidenceConflicts.length || plan.result?.diagnostics.some(d=>d.code==='conflict')) throw Error('Scene review cannot be evaluated')
  const contexts=new Map<string,Completeness>()
  const total=emptyCompleteness()
  const pending=[]
  for(const step of plan.visible) {
    const context=contexts.get(step.entity.type)??emptyCompleteness()
    contexts.set(step.entity.type,context)
    const status=step.answer?.status??'unreviewed'
    for(const count of [total,context]) {
      count.total++
      if(status==='unreviewed') count.unanswered++
      else count.reviewed++
      if(status==='reviewed-unknown') count.unknown++
      if(status==='not-applicable') count.notApplicable++
    }
    if(status==='unreviewed') pending.push({key:step.key,entity:step.entity,label:step.label,prompt:step.prompt})
  }
  return {total,contexts,pending}
}
export function addCompleteness(a:Completeness,b:Completeness):Completeness {
  return {total:a.total+b.total,reviewed:a.reviewed+b.reviewed,unknown:a.unknown+b.unknown,
    unanswered:a.unanswered+b.unanswered,notApplicable:a.notApplicable+b.notApplicable}
}
export function percent(c:Completeness) {
  return c.total?Math.round(100*c.reviewed/c.total)+'%':'N/A'
}

export const contextOrder = ['scene','character','appearance','performer','song_usage','recording'] as const
export function contextLabel(key:string) {
  switch(key) {
    case 'scene': return 'Scene'
    case 'character': return 'Character'
    case 'appearance': return 'Appearance'
    case 'performer': return 'Performer'
    case 'song_usage': return 'Song usage'
    case 'recording': return 'Recording'
    default: return key.replaceAll('_',' ').replace(/^./,value=>value.toUpperCase())
  }
}
export function contextRank(key:string) {
  const index=(contextOrder as readonly string[]).indexOf(key)
  return index<0?contextOrder.length:index
}
