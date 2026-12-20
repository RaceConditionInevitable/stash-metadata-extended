import {expect,test,vi,afterEach} from 'vitest'
import {render,cleanup,fireEvent} from '@testing-library/svelte'
import {sample,twoWearers} from '../m3/sample'
import {newCharacter} from '../../src/core/model'
import {identities,results,frameFor} from '../../src/core/characters'
import {characterRoute,characterLink,resolveRoute} from '../../src/plugin/routes'
import {characterLibrary} from '../../src/adapters/stash/characters'
import Portrait from '../../src/ui/characters/Portrait.svelte'

const options={search:'',appearances:false,multiple:false,status:'all',sort:'Scene ID'}
const person={id:'b',name:'Shared'}
function fixtures(){
  const first=twoWearers(sample('1'))
  first.appearances.push({...newCharacter('A','variant','a').appearance,label:'Blue'})
  return [...identities(first,'Train',[person]),...identities(twoWearers(sample('2')),'River',[person])]
}

test('scene and appearance routes encode each local ID and reject malformed paths',()=>{
  const hash=characterLink('1','a/#','b %?')
  expect(resolveRoute(hash).id).toBe('characters')
  expect(characterRoute(hash)).toEqual({scene:'1',character:'a/#',appearance:'b %?'})
  for(const path of ['1','1/a/appearances/','1/%zz','0/a','1/a/extra'])
    expect(characterRoute('#characters/'+path)).toBeNull()
})

test('shared performer and matching local IDs never coalesce across scenes or variants',()=>{
  const rows=fixtures()
  expect(results(rows,options)).toHaveLength(4)
  expect(results(rows,{...options,search:'shared'}).map(r=>r.scene)).toEqual(['1','2'])
  expect(results(rows,{...options,appearances:true})).toHaveLength(5)
  expect(results(rows,{...options,appearances:true,search:'blue'})[0].look?.id).toBe('variant')
  expect(results(rows,{...options,multiple:true})).toEqual([rows[0]])
  expect(results(rows,{...options,status:'unknown'})).toHaveLength(2)
  const missing=identities(twoWearers(sample('1')),'Test',[])
  expect(results(missing,{...options,status:'missing'}).map(r=>r.character.id)).toEqual(['A'])
  expect(results(missing,{...options,status:'unknown'}).map(r=>r.character.id)).toEqual(['B'])
})

test('invalid owners and duplicate local IDs are not resolved by guessing',()=>{
  const doc=twoWearers(sample())
  doc.appearances[0].characterId='absent'
  expect(()=>identities(doc,'',[])).toThrow()
  doc.characters.push(doc.characters[0])
  expect(()=>identities(doc,'',[])).toThrow()
})

test('a variant never borrows a sibling frame and unsafe artwork is ignored',async()=>{
  const entry=fixtures()[0]
  entry.variants[0].references=[{assetId:'png:'+'a'.repeat(64)}]
  entry.variants[1].references=[{assetId:'https://example.invalid'}]
  expect(frameFor(entry)).toBeTruthy()
  const item={...entry,look:entry.variants[1]}
  expect(frameFor(item)).toBeUndefined()
  let opened=false
  const screen=render(Portrait,{entry:item,open:()=>opened=true})
  expect(screen.container.querySelector('[data-cover="character"]')).toBeTruthy()
  await fireEvent.click(screen.getByRole('button',{name:'Blue'}))
  expect(opened).toBe(true)
  cleanup()
})

afterEach(()=>vi.unstubAllGlobals())

test('gallery reads bounded pages, surfaces foreign documents and rejects shifting results',async()=>{
  const instanceId='17a28fe7-e67c-4164-bc11-6f7a696b5310'
  const pages:number[]=[]
  let repeat=false
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const {query,variables}=JSON.parse(String(init.body))
    const ok=(data:unknown)=>Response.json({data})
    if(query.startsWith('query Version')) return ok({
      version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}
    })
    if(query.startsWith('mutation Operation')) {
      expect(variables.args).toEqual({mode:'taxonomy.read'})
      return ok({runPluginOperation:{version:1,revision:0,instanceId,categories:[],pending:null}})
    }
    expect(query).toMatch(/^query CharacterPage/)
    const {filter}=variables
    expect(filter.per_page).toBe(40)
    pages.push(filter.page)
    const scenes=Array.from({length:filter.page===1?40:1},(_,i)=>{
      const id=String(repeat?1:i+1+40*(filter.page-1))
      const doc=twoWearers(sample(id,'1'))
      if(id!=='3') doc.instanceId=instanceId
      return {id,title:'Scene '+id,files:[{id:'1',basename:'film.mp4'}],performers:[],
        custom_fields:{'smx.scene.v1':JSON.stringify(doc)}}
    })
    return ok({findScenes:{count:41,scenes}})
  })
  const reader=await characterLibrary(new AbortController().signal)
  const data=await reader.scan(()=>{})
  expect(pages).toEqual([1,2])
  expect(data.skipped).toEqual(['3'])
  expect(data.rows).toHaveLength(80)
  repeat=true
  await expect(reader.scan(()=>{})).rejects.toThrow('Repeated scene')
})
