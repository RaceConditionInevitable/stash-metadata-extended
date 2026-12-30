import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, fireEvent } from '@testing-library/svelte'
import { detailId } from '../../src/plugin/routes'
import Card from '../../src/ui/shared/Card.svelte'
import Confirm from '../../src/ui/shared/Confirm.svelte'
import Field from '../../src/ui/shared/Field.svelte'
import Notice from '../../src/ui/shared/Notice.svelte'
import Review from '../../src/ui/shared/Review.svelte'
import TagSelector from '../../src/ui/shared/TagSelector.svelte'

afterEach(()=>{cleanup(); vi.restoreAllMocks()})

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
  await fireEvent.click(view.getByRole('button',{name:'Select Example'}))
  expect(select).toHaveBeenCalledOnce()
  expect(open).not.toHaveBeenCalled()
  await view.rerender({...props,selected:true,list:true})
  expect(view.getByRole('button',{name:'Select Example'}).getAttribute('aria-pressed')).toBe('true')
  await fireEvent.click(view.getByRole('button',{name:'Example'}))
  expect(open).toHaveBeenCalledOnce()
})
