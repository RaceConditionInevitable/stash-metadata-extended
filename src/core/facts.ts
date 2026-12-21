import type {Assignment,Definition,EntityRef,Scene,Signature} from './model.ts'
import {perspectives,refKey} from './relationships.ts'
import {timingOf} from './time.ts'

export function participants(doc:Scene, people:{id:string,name:string}[]) {
  const options:{ref:EntityRef,label:string}[]=[]
  function add(type:EntityRef['type'],id:string,label:string) {
    options.push({ref:{type,id},label})
  }
  add('scene',doc.sceneId,'Scene #'+doc.sceneId)
  for(const p of people) add('performer',p.id,p.name+' #'+p.id)
  for(const [i,c] of doc.characters.entries()) {
    const name=c.label+' · '+(i+1)
    add('character',c.id,name)
    doc.appearances.filter(a=>a.characterId===c.id).forEach((a,j)=>
      add('appearance',a.id,name+' / '+a.label+' · '+(j+1)))
  }
  for(const u of doc.songUsages) add('song_usage',u.id,u.label??'Song usage #'+u.id)
  const labels=new Map(options.map(o=>[refKey(o.ref),o.label]))
  return {options,label:(ref:EntityRef)=>labels.get(refKey(ref))??ref.type+' #'+ref.id}
}

export function newFact(id:string,definition:Definition,sig:Signature,sceneId:string):Assignment {
  const slots=Object.fromEntries(sig.slots.map(s=>[s.id,
    s.min===1 && s.allowedTypes.length===1 && s.allowedTypes[0]==='scene'
      ?[{type:'scene' as const,id:sceneId}]:[]]))
  return {id,tagKey:definition.key,definitionRevision:definition.revision,signatureId:sig.id,
    slots,intervals:[],status:'confirmed',origin:'manual'}
}

export function factView(f:Assignment,definitions:Definition[],label:(ref:EntityRef)=>string) {
  const def=definitions.find(d=>d.key===f.tagKey)
  const sig=def?.signatures.find(s=>s.id===f.signatureId)
  const title=(def?.displayName??f.tagKey)+' · '+f.signatureId
  const roles=sig?.slots.map(s=>s.label+' — '+((f.slots[s.id]??[]).map(label).join(', ')||'Empty')).join(' · ')
  const time=f.intervals.map(t=>t.start+'–'+t.end+' s').join(', ')||
    (timingOf(f)==='whole-file'?'Whole file':'Timing unknown')
  const views=sig?perspectives(f,sig,label):[]
  const lines=sig?.slots.flatMap(s=>(f.slots[s.id]??[]).map(subject=>{
    const view=views.find(v=>v.slotId===s.id && refKey(v.subject)===refKey(subject))
    return {subject,text:label(subject)+' · '+(view?.text??s.label+' · '+roles)}
  }))??[]
  return {sig,title,roles,time,lines,summary:[title,roles,time,f.status,f.origin].join(' · ')}
}

// Old scenes used SVG paths. Prefer the verified projection for those facts,
// even if the user later removes or moves the music catalog mapping.
export function relationshipKeys(scene:Scene|null) {
  const prior=new Map<string,string>()
  const unresolved=new Set<string>()
  if(scene) {
    const keys=new Map(scene.assignments.map(f=>[f.id,f.tagKey]))
    const bound=new Set<string>()
    for(const owner of scene.lastProjection?.owners??[]) {
      if(owner.kind!=='tag' || !owner.localId) continue
      const key=keys.get(owner.localId)
      if(!key || key.startsWith('native:')) continue
      prior.set(owner.nativeId,key)
      bound.add(key)
    }
    const reviewed=scene.reviewStates.flatMap(r=>r.status==='answered'?r.excludedTagKeys:[])
    for(const key of [...keys.values(),...scene.externalNativeTagKeys,...reviewed]){
      if(!bound.has(key)) unresolved.add(key)
    }
  }
  return (tagId:string,path:string|null)=>prior.get(tagId)??
    (path && unresolved.has(path)?path:'native:'+tagId)
}
