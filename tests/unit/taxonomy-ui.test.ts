import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import Taxonomy from '../../src/ui/taxonomy/Taxonomy.svelte'
import {queries} from '../../src/adapters/stash/generated'
import {resolveRoute} from '../../src/plugin/routes'

afterEach(()=>{cleanup();vi.unstubAllGlobals()})

function mock(status=200) {
  vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} })
  const calls:string[]=[]
  const request=vi.fn(async (url:URL,options:RequestInit)=>{
    expect(url.pathname).toBe('/graphql')
    expect(options.credentials).toBe('same-origin')
    const {query,variables}=JSON.parse(String(options.body))
    calls.push(query)
    if(status!==200) return new Response(null,{status})
    const data=query===queries.Version?{
      version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}
    }:query===queries.Operation?{
      runPluginOperation:{version:1,instanceId:null,revision:0,categories:[],pending:null}
    }:{findTags:{count:0,tags:[]}}
    if(query===queries.Operation) expect(variables.args).toEqual({mode:'taxonomy.read'})
    return Response.json({data})
  })
  vi.stubGlobal('fetch',request)
  vi.stubGlobal('scrollTo',vi.fn())
  return calls
}

test('permission failure keeps retry available and empty state performs no writes',async()=>{
  mock(403)
  const ui=render(Taxonomy,{hash:'#all-tags'})
  expect(ui.getByRole('status').textContent).toContain('Reading')
  expect((await ui.findByRole('alert')).textContent).toContain('Permission')
  const calls=mock()
  await fireEvent.click(ui.getByRole('button',{name:'Retry'}))
  expect(await ui.findByText('No tags here.')).toBeTruthy()
  expect(calls).toEqual([queries.Version,queries.Operation,queries.TaxonomyTags])
})

test('missing category and malformed tag links have a safe exit',async()=>{
  mock()
  const ui=render(Taxonomy,{hash:'#categories/view/deleted'})
  await ui.findByText('Record not found')
  expect(ui.getByRole('link',{name:'Back to collection'}).getAttribute('href')).toBe('#categories')
  await ui.rerender({hash:'#all-tags/edit/%'})
  expect(ui.getByRole('link',{name:'Back to collection'}).getAttribute('href')).toBe('#all-tags')
  expect(resolveRoute('#all-tags/view/a%2Fb').id).toBe('all-tags')
  expect(resolveRoute('#categories/manage').id).toBe('categories')
})

test('aborts obsolete adapter requests on unmount',()=>{
  let signal:AbortSignal|undefined
  vi.stubGlobal('fetch',(_url:URL,opts:RequestInit)=>{
    signal=opts.signal!
    return new Promise(()=>{})
  })
  const ui=render(Taxonomy,{hash:'#categories'})
  ui.unmount()
  expect(signal?.aborted).toBe(true)
})
