// @vitest-environment node
import {expect,test} from 'vitest'
import {addOccurrence,characterName,identityGender,identifyOccurrence,performerField,readPerformerExtension} from '../../src/core/identity'
import {mergeOccurrences} from '../../src/core/characterMerge'
import {newCharacter,signature,type EntityRef} from '../../src/core/model'
import {questionnaire} from '../../src/core/questionnaire'
import {summarize} from '../../src/core/completeness'
import {openScene,planSave} from '../../src/core/sync'
import {validateDomain} from '../../src/core/validate'
import {performerRepository,profileFields} from '../../src/adapters/stash/performers'
import type {PerformerProfile,Request} from '../../src/adapters/stash/probe'
import {queries} from '../../src/adapters/stash/generated'
import {sample,twoWearers} from '../m3/sample'

test('adding a performer selects the existing occurrence, identification of a different occurrence requires a merge',()=>{
  const base=sample()
  const first=openScene(base)
  let n=0
  const ids=()=>String(++n)
  expect(addOccurrence(first,'b',ids)).toEqual({characterId:'1',appearanceId:'2'})
  expect(addOccurrence(first,'b',ids)).toEqual({characterId:'1',appearanceId:'2'})
  expect(n).toBe(2)
  const other=newCharacter(ids(),ids(),'Unidentified visitor')
  first.characters.push(other.character)
  first.appearances.push(other.appearance)
  const before=structuredClone(first)
  expect(identifyOccurrence(first,other.character.id,'b')).toEqual({kind:'merge',source:'3',destination:'1'})
  expect(first).toEqual(before)
  const second=sample('other'), secondDoc=openScene(second)
  addOccurrence(secondDoc,'b',ids)
  expect(validateDomain(secondDoc,second.context).ok).toBe(true)
  const duplicate={...first,characters:[...first.characters,{...first.characters[0],id:'copy'}],
    appearances:[...first.appearances,{...first.appearances[0],id:'copy-look',characterId:'copy'}]}
  expect(validateDomain(duplicate,base.context)).toMatchObject({ok:false,issues:[{code:'duplicate-performer'}]})
  expect(planSave(base,base,duplicate).status).toBe('blocked')
  const stored={...base,performers:['a','b'],field:JSON.stringify(duplicate)}
  expect(openScene(stored,[],true)).toEqual(duplicate)
  expect(planSave(stored,stored,mergeOccurrences(duplicate,'copy','1').scene).status).toBe('ready')
  expect(characterName(first.characters[0],[{id:'b',name:'Native profile'}])).toBe('Native profile')
  expect(first.characters[0].label).toBe('')
  expect(questionnaire(first,base.context,'detailed').visible.filter(step=>step.id==='character')).toHaveLength(2)
  expect(summarize(questionnaire(first,base.context,'detailed')).contexts.get('character')?.total).toBe(2)
})

test('merge preserves appearances and timed events and requires explicit repair of facts and reviews',()=>{
  const base=sample(),doc=twoWearers(base)
  const [a,b]=doc.characters
  b.notes='On the roof'
  b.gender='FEMALE'
  b.references=[{assetId:'portrait',timestamp:1}]
  doc.appearances[1].intervals=[{start:1,end:3}]
  const character=(id:string):EntityRef=>({type:'character',id})
  doc.reviewStates.push({questionId:'identity',entity:character('A'),status:'answered',explicitNone:false,excludedTagKeys:[]},
    {questionId:'identity',entity:character('B'),status:'reviewed-unknown'})
  const definition=base.context.definitions.definitions[0]
  definition.signatures.push(signature.parse({id:'role',distinctBy:'character',repeatable:true,
    slots:[{id:'in',label:'In',allowedTypes:['appearance','character','performer'],min:1,max:1},
      {id:'out',label:'Out',allowedTypes:['character'],min:1,max:1}]}))
  const slots={in:[{type:'appearance',id:'lookA'} as const],out:[character('B')]}
  for(const time of [1,3]) doc.assignments.push({id:'event-'+time,tagKey:definition.key,signatureId:'role',slots,
    origin:'manual',status:'confirmed',intervals:[{start:time,end:time+1}]})
  expect(validateDomain(doc,base.context).ok).toBe(true)
  const preview=mergeOccurrences(doc,b.id,a.id)
  expect(preview.conflicts).toHaveLength(1)
  const resolved=mergeOccurrences(doc,b.id,a.id,{[preview.conflicts[0].key]:'source'})
  expect(doc.characters).toHaveLength(2)
  expect(resolved.scene.reviewStates).toEqual([{questionId:'identity',entity:character('A'),status:'reviewed-unknown'}])
  expect(resolved.scene.characters[0]).toMatchObject({gender:'FEMALE',references:b.references})
  expect(resolved.scene.characters[0].notes).toContain(b.notes)
  expect(resolved.scene.appearances[1]).toEqual({...doc.appearances[1],characterId:'A'})
  expect(resolved.scene.assignments.slice(-2).map(f=>[f.id,f.intervals,f.slots.out])).toEqual(
    doc.assignments.slice(-2).map(f=>[f.id,f.intervals,[character('A')]]))
  expect(validateDomain(resolved.scene,base.context)).toMatchObject({ok:false,issues:[{code:'opposite-roles'},{code:'opposite-roles'}]})
  resolved.scene.assignments.at(-1)!.slots.in=[{type:'performer',id:'b'}]
  expect(validateDomain(resolved.scene,base.context)).toMatchObject({ok:false,issues:[{code:'opposite-roles'},{code:'opposite-roles'}]})
  definition.signatures.at(-1)!.distinctBy='entity'
  expect(validateDomain(resolved.scene,base.context).ok).toBe(true)
  expect(identityGender(resolved.scene.characters[0],{b:null})).toBeUndefined()
})

test('extension reads are scoped and the performer repository verifies partial writes and lost creations',async()=>{
  const profile:PerformerProfile={id:'2',name:'Native',gender:'FEMALE',alias_list:[],details:null,
    tags:[{id:'4',name:'Global tag'}],scene_count:0,updated_at:'before',custom_fields:{other:'keep'}}
  const profiles=new Map([[profile.id,structuredClone(profile)]])
  const instanceId='11111111-1111-4111-8111-111111111111'
  let creates=0,writes=0
  async function send({query,variables}:Request) {
    const success=(data:unknown)=>({status:200,body:{data}})
    if(query===queries.Version)return success({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(query===queries.PerformerProfile)return success({findPerformer:profiles.get(String(variables.id))})
    if(query===queries.Operation)return success({runPluginOperation:{version:1,revision:1,instanceId,categories:[],pending:null}})
    if(query===queries.PerformerLibrary) {
      const filter=variables.criteria as {custom_fields?:{field:string,value:string[]}[]}|undefined
      const receipt=filter?.custom_fields?.[0]
      const performers=[...profiles.values()].filter(p=>!receipt||p.custom_fields[receipt.field]===receipt.value[0])
      return success({findPerformers:{count:performers.length,performers}})
    }
    if(query===queries.PerformerCreate) {
      creates++
      const input=variables.input as ReturnType<typeof profileFields>&{custom_fields:Record<string,string>}
      profiles.set('3',{...profile,...input,id:'3',tags:[],custom_fields:input.custom_fields})
      return {status:503,body:null}
    }
    if(query===queries.PerformerWrite) {
      writes++
      const {id,custom_fields,...patch}=variables.input as {id:string,custom_fields?:{partial?:Record<string,string>,remove?:string[]}}
      const row=profiles.get(id)!
      const fields={...row.custom_fields,...custom_fields?.partial}
      for(const field of custom_fields?.remove??[]) delete fields[field]
      profiles.set(id,{...row,...patch,custom_fields:fields,updated_at:String(writes)})
      return success({performerUpdate:{id}})
    }
    throw Error('Unexpected request')
  }
  const repo=performerRepository(new AbortController().signal,send)
  expect(await repo.all()).toEqual([profile])
  const extension={version:1 as const,performerId:'2',revision:1,instanceId}
  const after=await repo.save(profile,{...profileFields(profile),name:'Renamed'},{extension})
  expect(readPerformerExtension(after.custom_fields[performerField],'2',instanceId)).toEqual(extension)
  expect(after.custom_fields.other).toBe('keep')
  expect(()=>readPerformerExtension(after.custom_fields[performerField],'3',instanceId)).toThrow()
  expect(()=>readPerformerExtension(after.custom_fields[performerField],'2',null)).toThrow()
  expect(()=>readPerformerExtension(JSON.stringify({...extension,version:2}),'2',instanceId)).toThrow()
  await expect(repo.save(profile,profileFields(profile))).rejects.toThrow('changed')
  expect((await repo.save(after,profileFields(after),{extension:null})).custom_fields).toEqual({other:'keep'})
  const token=crypto.randomUUID(),draft={...profileFields(profile),name:'New fictional character',tag_ids:[]}
  expect((await repo.create(draft,token)).id).toBe('3')
  expect((await repo.recoverCreation(token))?.id).toBe('3')
  expect((await repo.create(draft,token)).id).toBe('3')
  expect(creates).toBe(1)
})
