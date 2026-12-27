import {test, expect, vi} from 'vitest'
import {render, fireEvent} from '@testing-library/svelte'
import Shell from '../../src/ui/Shell.svelte'
import {entryUrl, installEntry} from '../../src/plugin/navigation'
import {defaultPreferences} from '../../src/core/preferences'

test('entry retains only same-origin Stash prefixes', () => {
  const origin = 'https://example.test'
  expect(entryUrl('/nested/plugin/smx/javascript?v=123',origin)).toBe(origin+'/nested/plugin/smx/assets/index.html')
  expect(entryUrl('https://elsewhere.test/javascript', origin)).toBeUndefined()
  expect(entryUrl('/unrelated', origin)).toBeUndefined()
})

test('entry survives navbar replacement and disposes its observer', async () => {
  const brand = document.createElement('a')
  brand.className = 'navbar-brand'
  const dispose = installEntry('/test')
  document.body.append(brand)
  await Promise.resolve()
  expect(document.querySelectorAll('#smx-entry')).toHaveLength(1)
  document.querySelector('#smx-entry')?.remove()
  await Promise.resolve()
  expect(document.querySelectorAll('#smx-entry')).toHaveLength(1)
  dispose()
  brand.remove()
  await Promise.resolve()
  expect(document.querySelector('#smx-entry')).toBeNull()
})

test('one hash listener persists across routes and is removed on unmount', async () => {
  vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} })
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const {query}=JSON.parse(String(init.body))
    const ok=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}})
    if(query.startsWith('query Version'))return ok({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(query.startsWith('mutation Operation'))return ok({runPluginOperation:structuredClone(defaultPreferences)})
    throw Error('Unexpected request')
  })
  const add = vi.spyOn(window, 'addEventListener')
  const remove = vi.spyOn(window, 'removeEventListener')
  try {
    const view = render(Shell)
    await vi.waitFor(()=>expect(view.queryByText('Loading preferences…')).toBeNull())
    const nav = view.getByRole('navigation')
    for (const [hash, title] of [['#songs','Songs'], ['#bad','Dashboard'], ['#scenes','Scenes']]) {
      history.replaceState(null, '', hash)
      await fireEvent(window, new HashChangeEvent('hashchange'))
      expect(view.getByRole('navigation')).toBe(nav)
      expect(view.getByRole('heading', {level:1}).textContent).toBe(title)
      expect(view.getByRole('link', {current:'page'}).textContent?.trim()).toBe(title)
    }
    const handlers = add.mock.calls.filter(([event]) => event === 'hashchange')
    expect(handlers).toHaveLength(1)
    view.unmount()
    expect(view.queryByRole('navigation')).toBeNull()
    expect(remove.mock.calls.some(([event, fn]) =>
      event === 'hashchange' && fn === handlers[0][1])).toBe(true)
  } finally {
    history.replaceState(null, '', '/')
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})
