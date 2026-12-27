import {expect,test} from 'vitest'
import {characterIdentification} from '../../src/core/identification'
import {linkPerformer,newCharacter} from '../../src/core/model'
import {sample,twoWearers} from '../m3/sample'

test('character identification counts local unknowns after adoption, identification and corrupt evidence',()=>{
  const base=sample(),doc=twoWearers(base)
  expect(characterIdentification([doc,null])).toEqual({unknownCharacters:1,incompleteCharacters:0})
  const unknown=doc.characters.find(character=>character.identityStatus==='unknown')!
  doc.characters=doc.characters.map(character=>character.id===unknown.id?linkPerformer(character,'c'):character)
  expect(characterIdentification([doc])).toEqual({unknownCharacters:0,incompleteCharacters:0})
  const pair=newCharacter('adopted-unknown','adopted-look','Adopted visitor')
  doc.characters.push(pair.character)
  doc.appearances.push(pair.appearance)
  expect(characterIdentification([doc])).toEqual({unknownCharacters:1,incompleteCharacters:0})
  const corrupt=structuredClone(doc)
  corrupt.characters.push({...corrupt.characters[0],id:'duplicate'})
  expect(characterIdentification([doc,corrupt])).toEqual({unknownCharacters:1,incompleteCharacters:1})
  expect(characterIdentification([doc,undefined])).toEqual({unknownCharacters:1,incompleteCharacters:1})
  const missingAppearance=structuredClone(doc)
  missingAppearance.appearances[0].characterId='absent'
  expect(characterIdentification([missingAppearance])).toEqual({unknownCharacters:0,incompleteCharacters:1})
})
