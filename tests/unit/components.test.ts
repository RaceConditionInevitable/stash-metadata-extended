import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, fireEvent } from '@testing-library/svelte'
import { createRawSnippet } from 'svelte'
import { detailId } from '../../src/plugin/routes'
import Card from '../../src/ui/shared/Card.svelte'
import Confirm from '../../src/ui/shared/Confirm.svelte'
import Field from '../../src/ui/shared/Field.svelte'
import Notice from '../../src/ui/shared/Notice.svelte'
import Review from '../../src/ui/shared/Review.svelte'
import TagSelector from '../../src/ui/shared/TagSelector.svelte'
import Workspace from '../../src/ui/shared/Workspace.svelte'
import Picture from '../../src/ui/taxonomy/Picture.svelte'

afterEach(()=>{cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals()})

test('detail segments decode once and reject invalid paths',()=>{
  expect(detailId('#a/m%2F1','#a')).toBe('m/1')
  expect(detailId('#a/m%252F1','#a')).toBe('m%2F1')
  for (const hash of ['#a/',' #a/x','#a/x/y','#a/%']) expect(detailId(hash,'#a')).toBeNull()
})

test.each(['media','entity'] as const)('%s card restricts links and handles missing art',async variant=>{
  const props={variant,title:'Example',meta:'Sample',href:'#example',image:'https://invalid.example/photo'}
  const view=render(Card,props)
  expect(view.getByRole('link',{name:'Example'}).getAttribute('href')).toBe('#example')
  expect(view.queryByText('No image')).toBeTruthy()
  await view.rerender({...props,image:'/local.png'})
  await fireEvent.error(view.getByRole('presentation'))
  expect(view.getByText('No image')).toBeTruthy()
  await view.rerender({...props,href:'javascript:void(0)'})
  expect(view.queryByRole('link')).toBeNull()
})

test('tag choices use stable IDs even with identical labels',async()=>{
  const view=render(TagSelector,{label:'Tags',options:[{id:'a',label:'Pop'},{id:'b',label:'Pop'}]})
  const [a,b]=view.getAllByRole('button',{name:'Pop'})
  await fireEvent.click(b)
  expect(b.getAttribute('aria-pressed')).toBe('true')
  expect(a.getAttribute('aria-pressed')).toBe('false')
  await fireEvent.click(b)
  expect(b.getAttribute('aria-pressed')).toBe('false')
})

test('field links its label, hint and validation message',async()=>{
  const view=render(Field,{label:'Name',hint:'Required'})
  const input=view.getByLabelText('Name')
  expect(input.getAttribute('aria-describedby')).toBe(view.getByText('Required').id)
  await view.rerender({label:'Name',error:'Enter a name'})
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe(view.getByRole('alert').id)
})

test('field keeps hint and disabled reason associated with required input',async()=>{
  const view=render(Field,{label:'Scene code',hint:'Read-only identifier from the source library.',required:true,disabled:true})
  const input=view.getByLabelText('Scene code') as HTMLInputElement
  expect(input.disabled).toBe(true)
  expect(input.required).toBe(true)
  expect(input.getAttribute('aria-invalid')).toBe('false')
  expect(input.getAttribute('aria-describedby')).toBe(view.getByText('Read-only identifier from the source library.').id)
})

test('notices announce failure, retry and dismiss success',async()=>{
  const retry=vi.fn(), dismiss=vi.fn()
  const view=render(Notice,{kind:'error',message:'Failed',retry})
  expect(view.getByRole('alert').textContent).toBe('Failed')
  await fireEvent.click(view.getByRole('button',{name:'Retry'}))
  expect(retry).toHaveBeenCalledOnce()
  await view.rerender({kind:'success',message:'Ready',dismiss,retry:undefined})
  expect(view.getByRole('status').textContent).toBe('Ready')
  await fireEvent.click(view.getByRole('button',{name:'Dismiss'}))
  expect(dismiss).toHaveBeenCalledOnce()
})

test.each(['loading','empty','missing','permission','partial','unsaved','conflict'] as const)('reports %s',kind=>{
  const view=render(Notice,{kind,message:kind})
  expect(view.getByRole(kind==='conflict'?'alert':'status').textContent).toBe(kind)
})

test('review renders changes as text',()=>{
  const view=render(Review,{changes:[{label:'Tags',before:'A',after:'<img>',conflict:true}]})
  expect(view.getByText('<img>').tagName).toBe('INS')
  expect(view.getByText('Conflict')).toBeTruthy()
})

test('cancel restores the opener without confirming',async()=>{
  const confirm=vi.fn(), cancel=vi.fn()
  const view=render(Confirm,{title:'Review',confirm,cancel})
  const dialog=view.container.querySelector('dialog')!
  dialog.showModal=()=>{dialog.open=true}
  dialog.close=()=>{dialog.open=false}
  const opener=document.createElement('button')
  document.body.append(opener)
  opener.focus()
  view.component.show()
  await fireEvent.click(view.getByRole('button',{name:'Cancel'}))
  expect(document.activeElement).toBe(opener)
  opener.remove()
  expect(cancel).toHaveBeenCalledOnce()
  expect(confirm).not.toHaveBeenCalled()
})

test('dialog cancel event dismisses without confirming and restores the opener',async()=>{
  const confirm=vi.fn(), cancel=vi.fn()
  const view=render(Confirm,{title:'Review',confirm,cancel})
  const dialog=view.container.querySelector('dialog')!
  dialog.showModal=()=>{dialog.open=true}
  dialog.close=()=>{dialog.open=false}
  const opener=document.createElement('button')
  document.body.append(opener)
  opener.focus()
  view.component.show()
  dialog.dispatchEvent(new Event('cancel',{cancelable:true}))
  expect(dialog.open).toBe(false)
  expect(document.activeElement).toBe(opener)
  expect(cancel).toHaveBeenCalledOnce()
  expect(confirm).not.toHaveBeenCalled()
  opener.remove()
})

test('dialog wraps focus in both directions and confirms once',async()=>{
  const confirm=vi.fn()
  const view=render(Confirm,{title:'Confirm edit',confirm})
  const dialog=view.container.querySelector('dialog')!
  dialog.showModal=()=>{dialog.open=true}
  dialog.close=()=>{dialog.open=false}
  view.component.show()
  const first=view.getByRole('button',{name:'Cancel'})
  const last=view.getByRole('button',{name:'Confirm'})
  for (const control of [first,last]) {
    vi.spyOn(control,'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList)
  }
  first.focus()
  await fireEvent.keyDown(first,{key:'Tab',shiftKey:true})
  expect(document.activeElement).toBe(last)
  await fireEvent.keyDown(last,{key:'Tab'})
  expect(document.activeElement).toBe(first)
  await fireEvent.click(last)
  expect(confirm).toHaveBeenCalledOnce()
  expect(dialog.open).toBe(false)
})

test.each(['scene','character','unknown','tag','category','song'] as const)('separate browse and selection actions for %s',async variant=>{
  const open=vi.fn(),select=vi.fn()
  const props={variant,title:'Example',meta:'Sample',open,select}
  const view=render(Card,props)
  expect(view.getByRole('article').dataset.kind).toBe(variant)
  expect(view.container.querySelector('.picture')?.classList.contains('smx-media-well')).toBe(true)
  expect(view.container.querySelector('.picture')?.classList.contains(variant==='scene'?'smx-media-well--scene':variant==='character'||variant==='unknown'?'smx-media-well--portrait':'smx-media-well--square')).toBe(true)
  expect(view.container.querySelector('button button,a button,button a')).toBeNull()
  await fireEvent.click(view.getByRole('button',{name:'Select Example'}))
  expect(select).toHaveBeenCalledOnce()
  expect(open).not.toHaveBeenCalled()
  await view.rerender({...props,selected:true,list:true})
  expect(view.getByRole('button',{name:'Select Example'}).getAttribute('aria-pressed')).toBe('true')
  await fireEvent.click(view.getByRole('button',{name:'Example'}))
  expect(open).toHaveBeenCalledOnce()
})

test('card reserves the media well for missing and failed artwork',async()=>{
  const view=render(Card,{variant:'scene',title:'Missing',meta:'Sample',open:vi.fn()})
  expect(view.getByText('No image')).toBeTruthy()
  await view.rerender({variant:'scene',title:'Failed',meta:'Sample',image:'/missing-art.png',open:vi.fn()})
  const image=view.container.querySelector('img')!
  await fireEvent.error(image)
  expect(view.getByText('No image')).toBeTruthy()
  expect(view.container.querySelector('.picture')?.classList.contains('smx-media-well--scene')).toBe(true)
})

test('picture contains artwork inside a well and falls back or reports failure',async()=>{
  const view=render(Picture,{src:'/local-art.png',alt:'Portrait',fallback:{kind:'character',id:'performer/1'}})
  expect(view.getByAltText('Portrait')).toBeTruthy()
  await fireEvent.error(view.getByAltText('Portrait'))
  expect(view.container.querySelector('[data-cover="character"]')).toBeTruthy()
  await view.rerender({src:'/local-art-2.png',alt:'Portrait',fallback:undefined})
  await fireEvent.error(view.getByAltText('Portrait'))
  expect(view.getByText('Image unavailable')).toBeTruthy()
})

test('workspace overlay traps textarea and custom tabbable controls, respects dialogs and restores opener',async()=>{
  vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} })
  const rects=vi.spyOn(Element.prototype,'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList)
  const children=createRawSnippet(()=>({render:()=>`<div><button type="button">Opener</button></div>`}))
  const filters=createRawSnippet(()=>({render:()=>`<div><p>Filters</p></div>`}))
  const inspector=createRawSnippet(()=>({render:()=>`<div><label>Note <textarea></textarea></label><a href="#detail">Custom link</a><button type="button">Open details</button></div>`}))
  const view=render(Workspace,{children,filters,inspector,visible:true})
  const opener=view.getByRole('button',{name:'Opener'})
  opener.focus()
  await view.component.show('Inspector')
  const panel=view.getByRole('complementary',{name:'Inspector'})
  expect(panel.getAttribute('data-layout')).toBe('overlay')
  expect(document.activeElement).toBe(panel)
  const note=view.getByLabelText('Note'), link=view.getByRole('link',{name:'Custom link'})
  const controls=Array.from(panel.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,textarea:enabled,a[href]'))
  const first=controls[0], last=controls.at(-1)!
  expect(controls).toContain(note)
  expect(controls).toContain(link)
  expect(panel.closest('[inert]')).toBeNull()
  expect(panel.getClientRects().length).toBeGreaterThan(0)
  const key = (key: string, shiftKey = false) => window.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }))
  last.focus()
  key('Tab')
  expect(document.activeElement).toBe(first)
  first.focus()
  key('Tab', true)
  expect(document.activeElement).toBe(last)
  const dialog=document.createElement('dialog')
  dialog.setAttribute('open','')
  document.body.append(dialog)
  key('Escape')
  expect(view.queryByRole('complementary',{name:'Inspector'})).toBeTruthy()
  dialog.remove()
  key('Escape')
  await vi.waitFor(() => expect(view.queryByRole('complementary',{name:'Inspector'})).toBeNull())
  await vi.waitFor(() => expect(document.activeElement).toBe(opener))
  rects.mockRestore()
})
