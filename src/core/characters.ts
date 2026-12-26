import type {Appearance,Character,Scene} from './model'
import {characterName,occurrenceReferenceIssues,type CharacterProfile} from './identity'

export type Identity={
  scene:string
  title:string
  character:Character
  person?:CharacterProfile
  variants:Appearance[]
  facts?:number
}
export type Entry=Identity & {look?:Appearance}

export function identities(doc:Scene,title:string,people:NonNullable<Identity['person']>[]):Identity[] {
  const issues=occurrenceReferenceIssues(doc)
  if(issues.length) throw Error(issues.join('. '))
  const variants=new Map<string,Appearance[]>()
  for(const c of doc.characters) {
    variants.set(c.id,[])
  }
  for(const look of doc.appearances) {
    variants.get(look.characterId)!.push(look)
  }
  const owners=new Map(doc.appearances.map(a=>[a.id,a.characterId]))
  const byPerformer=new Map(doc.characters.flatMap(c=>c.performerId?[[c.performerId,c.id] as const]:[]))
  const facts=new Map<string,number>()
  for(const fact of doc.assignments) {
    if(fact.status!=='confirmed') continue
    const subjects=new Set(Object.values(fact.slots).flat().map(r=>r.type==='character'?r.id:
      r.type==='appearance'?owners.get(r.id):r.type==='performer'?byPerformer.get(r.id):undefined))
    for(const id of subjects) if(id!==undefined) facts.set(id,(facts.get(id)??0)+1)
  }
  return doc.characters.map(character=>({
    scene:doc.sceneId,title,character,variants:variants.get(character.id)!,
    person:people.find(p=>p.id===character.performerId),facts:facts.get(character.id)??0
  }))
}

export const orders=['Scene ID','Name A–Z','Name Z–A','Most appearances'] as const
export function results(rows:Identity[],options:{
  appearances:boolean,search:string,sort:string,status:string,multiple:boolean
}) {
  const query=options.search.trim().toLowerCase()
  const entries:Entry[]=[]
  for(const row of rows) {
    const {character,variants,person}=row
    if(options.multiple && variants.length<2) continue
    if(options.status==='missing' ? !character.performerId || person :
      options.status!=='all' && character.identityStatus!==options.status) continue
    const base=[row.title,'#'+row.scene,character.label,person?.name].some(s=>s?.toLowerCase().includes(query))
    const matches=(a:Appearance)=>a.label.toLowerCase().includes(query)
    if(options.appearances) {
      for(const look of variants) if(base || matches(look)) entries.push({...row,look})
    } else if(base || variants.some(matches)) entries.push(row)
  }
  const name=(row:Entry)=>row.look?.label??characterName(row.character,row.person?[row.person]:[])
  if(options.sort===orders[3]) entries.sort((a,b)=>b.variants.length-a.variants.length)
  else if(options.sort===orders[1] || options.sort===orders[2])
    entries.sort((a,b)=>name(a).localeCompare(name(b),'en')*(options.sort===orders[1]?1:-1))
  return entries
}

export function frameFor({look,character,variants}:Entry) {
  for(const item of look?[look,character]:[character,...variants]) {
    const ref=item.references?.find(r=>r.assetId && /^png:[a-f0-9]{64}$/.test(r.assetId))
    if(ref) return ref.assetId
  }
}
