import {z} from 'zod'
import type {Appearance,Character,Scene} from './model.ts'

export const metadataSchema=z.strictObject({
  title:z.string(),date:z.iso.date().nullable(),director:z.string(),code:z.string(),
  rating100:z.int().min(1).max(100).nullable(),organized:z.boolean(),details:z.string()
})
export type Metadata=z.infer<typeof metadataSchema>
export const labels:Record<keyof Metadata,string>={
  title:'Title',date:'Date',director:'Director',code:'Code',rating100:'Rating',organized:'Organized',details:'Description'
}
export function changedFields(before:Metadata,after:Metadata) {
  return (Object.keys(labels) as (keyof Metadata)[]).filter(key=>before[key]!==after[key])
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

export function changes(original:Scene,next:Scene,before:Metadata,after:Metadata) {
  const result=changedFields(before,after).map(k=>({
    label:labels[k],before:String(before[k]??'')||'Empty',after:String(after[k]??'')||'Empty'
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
  return result
}
