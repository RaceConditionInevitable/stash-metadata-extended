import {sceneSchema,type EntityRef,type ReviewState,type Scene} from './model.ts'
import {answerKey} from './sceneEdit.ts'

export type ReviewChoice='source'|'destination'|'clear'
export type ReviewConflict={key:string,source:ReviewState,destination:ReviewState}

export function mergeOccurrences(raw:Scene, sourceId:string, destinationId:string, choices:Readonly<Record<string,ReviewChoice>>={}) {
  const scene=sceneSchema.parse(raw)
  const source=scene.characters.find(c=>c.id===sourceId)
  const destination=scene.characters.find(c=>c.id===destinationId)
  if(!source||!destination?.performerId||sourceId===destinationId) throw Error('The occurrences changed. Select them again.')

  const moved=scene.appearances.filter(a=>a.characterId===sourceId)
  for(const appearance of moved) appearance.characterId=destinationId
  const map=(ref:EntityRef):EntityRef=>ref.type==='character'&&ref.id===sourceId?{...ref,id:destinationId}:ref
  const affected:string[]=[]
  for(const fact of scene.assignments) {
    let remapped=false
    for(const [role,refs] of Object.entries(fact.slots)) {
      fact.slots[role]=refs.map(ref=>{
        const next=map(ref)
        if(next!==ref || (ref.type==='appearance'&&moved.some(a=>a.id===ref.id))) remapped=true
        return next
      })
    }
    if(remapped) affected.push(fact.id)
  }

  const reviews=new Map(scene.reviewStates.filter(r=>map(r.entity)===r.entity)
    .map(r=>[answerKey(r.questionId,r.entity),r]))
  const conflicts:ReviewConflict[]=[]
  for(const prior of scene.reviewStates) {
    const entity=map(prior.entity)
    if(entity===prior.entity) continue
    const source={...prior,entity}
    const key=answerKey(source.questionId,entity)
    const destination=reviews.get(key)
    if(!destination || destination.status==='unreviewed') reviews.set(key,source)
    else if(source.status!=='unreviewed'&&!equalReview(source,destination)) {
      conflicts.push({key,source,destination})
      if(choices[key]==='source') reviews.set(key,source)
      if(choices[key]==='clear') reviews.delete(key)
    }
  }
  const label=source.label&&source.label!==destination.label?source.label:''
  const gender=source.gender&&source.gender!==destination.gender?source.gender:undefined
  const notes=[source.notes, destination.label&&label?'Scene label: '+label:'', destination.gender&&gender?'Local gender evidence: '+gender:''].filter(Boolean)
  if(notes.length) destination.notes=[destination.notes,`Merged occurrence #${source.id}\n${notes.join('\n')}`].filter(Boolean).join('\n\n')
  if(!destination.label) destination.label=source.label
  if(!destination.gender&&gender) destination.gender=gender
  if(source.references?.length) {
    const refKey=(ref:NonNullable<typeof source.references>[number])=>JSON.stringify([ref.assetId,ref.timestamp])
    const references=new Map([...(destination.references??[]),...source.references].map(ref=>[refKey(ref),ref]))
    destination.references=[...references.values()]
  }
  scene.characters=scene.characters.filter(c=>c.id!==sourceId)
  scene.reviewStates=[...reviews.values()]
  return {scene,affected,appearances:moved.map(a=>a.id),conflicts}
}

function equalReview(a:ReviewState,b:ReviewState) {
  return a.status===b.status && (a.status!=='answered' || (b.status==='answered' &&
    a.explicitNone===b.explicitNone &&
    JSON.stringify([...a.excludedTagKeys].sort())===JSON.stringify([...b.excludedTagKeys].sort())))
}
