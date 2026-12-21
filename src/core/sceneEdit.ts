import {z} from 'zod'
import type {Appearance,Character,Scene,Signature,EntityRef,ReviewState} from './model.ts'

export const metadataSchema=z.strictObject({
  title:z.string(),date:z.iso.date().nullable(),director:z.string(),code:z.string(),
  rating100:z.int().min(1).max(100).nullable(),organized:z.boolean(),details:z.string(),urls:z.array(z.string())
})
export type Metadata=z.infer<typeof metadataSchema>
export const labels:Record<keyof Metadata,string>={
  title:'Title',date:'Date',director:'Director',code:'Code',rating100:'Rating',organized:'Organized',details:'Description',urls:'URLs'
}
export function changedFields(before:Metadata,after:Metadata) {
  return (Object.keys(labels) as (keyof Metadata)[]).filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]))
}

// A flat native tag must be valid with just the current scene and no interval.
export function allowsScene(signatures:Signature[]) {
  return signatures.some(s=>s.intervalPolicy!=='required' && s.slots.some(target=>
    target.allowedTypes.includes('scene') && target.min<=1 &&
    s.slots.every(slot=>slot===target || slot.min===0)))
}

export function removableTag(scene:Scene,id:string) {
  const links=scene.lastProjection?.owners?.filter(o=>o.kind==='tag' && o.nativeId===id)
  return links?.length===1 && links[0].source==='direct' && links[0].localId===undefined
}

export function removal(scene:Scene,type:'character'|'appearance',id:string) {
  const people=scene.characters.filter(c=>type==='character' && c.id===id)
  const looks=scene.appearances.filter(a=>type==='character'?a.characterId===id:a.id===id)
  const includes=(ref:{type:string,id:string})=>ref.type==='character'?people.some(c=>c.id===ref.id):
    ref.type==='appearance' && looks.some(a=>a.id===ref.id)
  const blockers=[
    ...scene.assignments.filter(f=>Object.values(f.slots).flat().some(includes)).map(f=>'Assignment '+f.id),
    ...scene.reviewStates.filter(r=>includes(r.entity)).map(r=>'Question '+r.questionId)
  ]
  if(type==='appearance' && !scene.appearances.some(a=>a.characterId===looks[0]?.characterId && a.id!==id))
    blockers.push('Each character needs an appearance.')
  return {people,looks,blockers,references:[...people,...looks].reduce((n,r)=>n+(r.references?.length??0),0)}
}

export function describe(row:Character|Appearance) {
  const parts=[row.label]
  if('identityStatus' in row) {
    parts.push(row.performerId?'Performer #'+row.performerId:'Unknown',row.gender??'',row.notes??'')
  } else {
    parts.push(...row.intervals.map(r=>r.start+'–'+r.end+' s'))
    if(!row.intervals.length) parts.push(row.timing==='whole-file'?'Whole file':'Timing unknown')
  }
  for(const image of row.references??[]) {
    parts.push([image.assetId?'Frame '+image.assetId.slice(4,12):'Timestamp',
      image.timestamp!==undefined?image.timestamp+' s':''].join(' '))
  }
  return parts.filter(Boolean).join(' · ')
}

export function answerKey(questionId:string,entity:EntityRef) {
  return JSON.stringify([questionId,entity.type,entity.id])
}
export function answerLabel(answer?:ReviewState) {
  if(answer?.status==='answered') {
    if(answer.explicitNone) return 'Explicit none'
    if(answer.excludedTagKeys.length) return 'Excluded · '+answer.excludedTagKeys.join(', ')
    return 'Answered'
  }
  return answer?.status==='reviewed-unknown'?'Reviewed unknown':
    answer?.status==='not-applicable'?'N/A':'Not reviewed'
}

function describeUsage(u:Scene['songUsages'][number]) {
  return [u.label??'Song usage',u.recordingId?'Recording #'+u.recordingId:'Unidentified',
    u.intervals.map(t=>t.start+'–'+t.end+' s').join(', ')||(u.timing==='whole-file'?'Whole file':'Unknown timing'),
    u.sourceOffset!==undefined?'Source offset '+u.sourceOffset+' s':'',u.speed!==undefined?'Speed '+u.speed+'×':'',
    u.pitch!==undefined?'Pitch '+u.pitch:'',u.notes].filter(Boolean).join(' · ')
}

export function changes(original:Scene,next:Scene,before:Metadata,after:Metadata) {
  const display=(value:Metadata[keyof Metadata])=>
    (Array.isArray(value)?value.join(' · '):String(value??''))||'Empty'
  const result=changedFields(before,after).map(k=>({
    label:labels[k],before:display(before[k]),after:display(after[k])
  }))
  for(const kind of ['characters','appearances'] as const) {
    const ids=new Set([...original[kind],...next[kind]].map(r=>r.id))
    for(const id of ids) {
      const old=original[kind].find(r=>r.id===id)
      const row=next[kind].find(r=>r.id===id)
      if(JSON.stringify(old)===JSON.stringify(row)) continue
      const item=row??old!
      const parent='characterId' in item?
        (next.characters.find(c=>c.id===item.characterId)??original.characters.find(c=>c.id===item.characterId))?.label:null
      result.push({label:(parent?'Appearance of '+parent:'Character')+' · '+id.slice(0,8),
        before:old?describe(old):'New',after:row?describe(row):'Removed'})
    }
  }
  for(const id of new Set([...original.songUsages,...next.songUsages].map(u=>u.id))) {
    const a=original.songUsages.find(u=>u.id===id),b=next.songUsages.find(u=>u.id===id)
    if(JSON.stringify(a)!==JSON.stringify(b)) result.push({label:'Soundtrack usage · '+id.slice(0,8),
      before:a?describeUsage(a):'New',after:b?describeUsage(b):'Removed'})
  }
  const reviews=(doc:Scene)=>new Map(doc.reviewStates.map(r=>[answerKey(r.questionId,r.entity),r]))
  const previous=reviews(original), current=reviews(next)
  for(const key of new Set([...previous.keys(),...current.keys()])) {
    const a=previous.get(key), b=current.get(key)
    if(JSON.stringify(a)===JSON.stringify(b)) continue
    const r=b??a!
    result.push({label:'Question · '+r.questionId+' · '+r.entity.type+' #'+r.entity.id,
      before:answerLabel(a),after:answerLabel(b)})
  }
  return result
}
