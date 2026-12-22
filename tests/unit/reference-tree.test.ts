import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import ReferenceTree from '../../src/ui/shared/ReferenceTree.svelte'
import type {Category} from '../../src/core/taxonomy'
import {sample} from '../m3/sample'

afterEach(cleanup)

test('shared tree preserves incompatible folders, secondary memberships and optional artwork',async()=>{
  const category=(id:string,primary:string|null,kind:Category['kind'],secondary:string[]=[]):Category=>
    ({id,label:id,primary,secondary,kind,order:0,description:'',artwork:null})
  const categories=[category('Primary',null,'branch'),category('Other',null,'branch'),category('Empty',null,'branch'),
    category('leaf','Primary','leaf',['Other']),category('unused','Empty','leaf')]
  const definition=sample().context.definitions.definitions[0]
  const change=vi.fn()
  const props={kind:'category' as const,selected:'',change,categories,definitions:[definition],
    eligibleKeys:new Set([definition.key]),showArtwork:false}
  const ui=render(ReferenceTree,props)
  await fireEvent.click(ui.getByRole('button',{name:'Choose category'}))
  expect((ui.getByRole('button',{name:'Select category Primary'}) as HTMLButtonElement).disabled).toBe(false)
  expect((ui.getByRole('button',{name:'Select category Other'}) as HTMLButtonElement).disabled).toBe(false)
  const empty=ui.getByRole('button',{name:'Select category Empty'}) as HTMLButtonElement
  expect(empty.disabled).toBe(true)
  expect(empty.textContent).toContain('No compatible tags')
  expect(ui.container.querySelector('img')).toBeNull()
  await fireEvent.click(ui.getByRole('button',{name:'Expand Empty'}))
  expect((ui.getByRole('button',{name:'Select category unused'}) as HTMLButtonElement).disabled).toBe(true)
  await ui.rerender({...props,showArtwork:true,eligibleKeys:new Set<string>()})
  const primary=ui.getByRole('button',{name:'Select category Primary'}) as HTMLButtonElement
  expect(primary.disabled).toBe(true)
  expect(primary.querySelector('img')).not.toBeNull()
  await fireEvent.click(ui.getByRole('button',{name:'Expand Primary'}))
  expect((ui.getByRole('button',{name:'Select category leaf'}) as HTMLButtonElement).disabled).toBe(true)
  await ui.rerender({...props,showArtwork:true})
  const leaf=ui.getByRole('button',{name:'Select category leaf'}) as HTMLButtonElement
  expect(leaf.disabled).toBe(false)
  await fireEvent.click(leaf)
  expect(change).toHaveBeenCalledWith('leaf')
})

test('visual and tree navigation share canonical selections across five levels and secondary parents',async()=>{
  const category=(id:string,primary:string|null,kind:Category['kind'],secondary:string[]=[]):Category=>
    ({id,label:id,primary,secondary,kind,order:0,description:'',artwork:null})
  const categories=[category('Root',null,'branch'),category('Other',null,'branch'),
    category('Level 2','Root','branch'),category('Level 3','Level 2','branch'),
    category('Level 4','Level 3','branch'),category('Leaf','Level 4','leaf',['Other'])]
  const original=sample().context.definitions.definitions[0]
  const definitions=['pop-1','pop-2'].map(key=>({...original,key,displayName:'Pop',primaryCategoryId:'Leaf',secondaryCategoryIds:[]}))
  const props={kind:'question' as const,selected:'',change:vi.fn(),categories,definitions,changeTag:vi.fn(),selectedTags:[] as string[]}
  const ui=render(ReferenceTree,props)
  await fireEvent.click(ui.getByRole('button',{name:'Visual'}))
  for(const name of ['Root','Level 2','Level 3','Level 4','Leaf']) {
    await fireEvent.click(ui.getByRole('button',{name:'Open category '+name}))
  }
  await fireEvent.click(ui.getByRole('button',{name:'Select tag Pop pop-1'}))
  expect(props.changeTag).toHaveBeenCalledWith('pop-1')
  await ui.rerender({...props,selectedTags:['pop-1']})
  expect(ui.getByRole('button',{name:'Select tag Pop pop-1'}).getAttribute('aria-pressed')).toBe('true')
  expect(ui.getByRole('button',{name:'Select tag Pop pop-2'}).getAttribute('aria-pressed')).toBe('false')
  await fireEvent.click(ui.getByRole('button',{name:'Tree'}))
  await fireEvent.click(ui.getByRole('button',{name:'Expand Other'}))
  const leafButtons=ui.getAllByRole('button',{name:'Expand Leaf'})
  await fireEvent.click(leafButtons[0])
  expect(ui.getAllByRole('button',{name:'Select tag Pop pop-1'}).every(b=>b.getAttribute('aria-pressed')==='true')).toBe(true)
  await fireEvent.input(ui.getByRole('searchbox',{name:'Find tags or categories'}),{target:{value:'Pop'}})
  expect(ui.getAllByRole('button',{name:'Select tag Pop pop-1'})).toHaveLength(1)
  expect(ui.getAllByRole('button',{name:'Select tag Pop pop-2'})).toHaveLength(1)
})
