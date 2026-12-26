import { z } from 'zod'
import { linkPerformer, newCharacter, type Character, type EntityRef, type Scene } from './model.ts'
import { refKey } from './relationships.ts'

export const performerField = 'smx.performer.v1'
export const performerExtensionSchema = z.strictObject({
  version:z.literal(1), instanceId:z.uuid(), performerId:z.string().regex(/^[1-9]\d*$/), revision:z.int().positive()
})
export type PerformerExtension = z.infer<typeof performerExtensionSchema>
export type CharacterProfile = {id:string,name:string,gender?:string|null,image_path?:string|null}

export function readPerformerExtension(raw:unknown,id:string,instanceId:string|null) {
  if(raw===undefined) return null
  if(typeof raw!=='string') throw Error('Unsupported performer extension.')
  const extension=performerExtensionSchema.parse(JSON.parse(raw))
  if(extension.performerId!==id||extension.instanceId!==instanceId)
    throw Error('Performer extension belongs to a different performer or library.')
  return extension
}

export function characterName(character:Character,people:readonly CharacterProfile[] = []) {
  if(!character.performerId) return character.label
  return people.find(p=>p.id===character.performerId)?.name
    ?? (character.label ? `${character.label} (performer #${character.performerId})` : `Performer #${character.performerId}`)
}

export function identityGender(character:Character, genders?:Readonly<Record<string,string|null>>) {
  return character.performerId ? genders?.[character.performerId] ?? undefined : character.gender
}

export function performerGenders(people:readonly CharacterProfile[]) {
  return Object.fromEntries(people.map(person=>[person.id,person.gender??null]))
}

export function participantIdentity(scene:Pick<Scene,'characters'|'appearances'>) {
  const owners=new Map(scene.appearances.map(a=>[a.id,a.characterId]))
  const performers=new Map(scene.characters.map(c=>[c.id,c.performerId]))
  return (ref:EntityRef) => {
    if(ref.type==='performer') return refKey(ref)
    const occurrence=ref.type==='character' ? ref.id : ref.type==='appearance' ? owners.get(ref.id) : undefined
    if(occurrence===undefined) return refKey(ref)
    const performer=performers.get(occurrence)
    return performer ? refKey({type:'performer',id:performer}) : refKey({type:'character',id:occurrence})
  }
}

export function duplicatePerformers(characters:readonly Character[]) {
  const groups=new Map<string,Character[]>()
  for(const character of characters) {
    if(!character.performerId) continue
    const group=groups.get(character.performerId)??[]
    group.push(character)
    groups.set(character.performerId,group)
  }
  return [...groups].flatMap(([performerId,group])=>group.length>1 ? [{performerId,characters:group}] : [])
}

export function rosterLinks(scene:Pick<Scene,'characters'>|null|undefined, people:readonly CharacterProfile[]) {
  const represented=new Set(scene?.characters.map(c=>c.performerId))
  const native=new Set(people.map(p=>p.id))
  return {
    nativeOnly:people.filter(p=>!represented.has(p.id)),
    detached:scene?.characters.filter(c=>c.performerId&&!native.has(c.performerId))??[]
  }
}

export function hasUnrepresentedPerformers(scene:Pick<Scene,'characters'>, native:readonly string[]) {
  const represented=new Set(scene.characters.map(c=>c.performerId))
  return native.some(id=>!represented.has(id))
}

export function referencedPerformers(doc:Scene|null) {
  if(!doc) return []
  const refs=doc.assignments.flatMap(f=>Object.values(f.slots).flat()).concat(doc.reviewStates.map(s=>s.entity))
  return [...new Set([
    ...doc.characters.flatMap(c=>c.performerId?[c.performerId]:[]),
    ...refs.filter(ref=>ref.type==='performer').map(ref=>ref.id)
  ])].sort()
}

export function occurrenceReferenceIssues(doc:Scene) {
  const characters=new Set(doc.characters.map(c=>c.id))
  const appearances=new Set(doc.appearances.map(a=>a.id))
  const issues=duplicatePerformers(doc.characters).map(group=>`Duplicate occurrences for performer #${group.performerId}`)
  if(characters.size!==doc.characters.length||appearances.size!==doc.appearances.length)
    issues.push('Duplicate occurrence or appearance ID')
  if(doc.appearances.some(a=>!characters.has(a.characterId))) issues.push('An appearance has no occurrence')
  const represented=new Set(doc.appearances.map(a=>a.characterId))
  if(doc.characters.some(c=>!represented.has(c.id))) issues.push('An occurrence has no appearance')
  const refs=doc.assignments.flatMap(f=>Object.values(f.slots).flat()).concat(doc.reviewStates.map(r=>r.entity))
  if(refs.some(ref=>ref.type==='character'&&!characters.has(ref.id)||ref.type==='appearance'&&!appearances.has(ref.id)))
    issues.push('An assignment or review references a missing occurrence or appearance')
  return issues
}

// Use the same entry point for imports from the native roster and the picker.
export function addOccurrence(scene:Scene, performerId:string, ids:()=>string) {
  const existing=scene.characters.find(c=>c.performerId===performerId)
  if(existing) return {characterId:existing.id,appearanceId:scene.appearances.find(a=>a.characterId===existing.id)?.id}
  const {character,appearance}=newCharacter(ids(),ids(),'Unidentified')
  scene.characters.push(linkPerformer({...character,label:''},performerId))
  scene.appearances.push(appearance)
  return {characterId:character.id,appearanceId:appearance.id}
}

export function identifyOccurrence(scene:Scene, id:string, performerId:string) {
  const index=scene.characters.findIndex(c=>c.id===id)
  if(index<0) throw Error('Occurrence changed. Reload the scene.')
  const destination=scene.characters.find(c=>c.id!==id&&c.performerId===performerId)
  if(destination) return {kind:'merge' as const,source:id,destination:destination.id}
  scene.characters[index]=linkPerformer(scene.characters[index],performerId)
  return {kind:'linked' as const}
}
