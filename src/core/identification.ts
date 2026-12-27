import type {Scene} from './model'
import {occurrenceReferenceIssues} from './identity'

export type CharacterIdentification = {
  unknownCharacters: number
  incompleteCharacters: number
}

// Match the Unknown Characters gallery: count only valid stored documents with
// intact local occurrence references. Missing evidence is ignored; unreadable
// or inconsistent documents are reported as incomplete rather than unidentified.
export function characterIdentification(docs: readonly (Scene | null | undefined)[]): CharacterIdentification {
  let unknownCharacters = 0
  let incompleteCharacters = 0
  for(const doc of docs) {
    if(doc===undefined) {
      incompleteCharacters++
      continue
    }
    if(doc===null) continue
    if(occurrenceReferenceIssues(doc).length) {
      incompleteCharacters++
      continue
    }
    unknownCharacters += doc.characters.filter(character => character.identityStatus === 'unknown').length
  }
  return {unknownCharacters, incompleteCharacters}
}
