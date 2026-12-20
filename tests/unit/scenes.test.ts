import {expect, test, vi, afterEach} from 'vitest'
import {render, fireEvent, cleanup, waitFor} from '@testing-library/svelte'
import {pageVariables,media,title} from '../../src/adapters/stash/scenes'
import {readResponse} from '../../src/adapters/stash/probe'
import {detailId,resolveRoute} from '../../src/plugin/routes'
import Scenes from '../../src/ui/scenes/Scenes.svelte'

const version={version:{version:'v0.32.1',hash:'297623e8a'},systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}}
const ok=(data:unknown)=>Response.json({data})
afterEach(()=>{cleanup(); vi.unstubAllGlobals();history.replaceState(null,'','/')})

test('bounded queries combine native IDs, text, page and direction',()=>{
  const item={id:'23',name:'Duplicate'}
  expect(pageVariables({tags:[item],performers:[item],search:'  abc ',sort:'Title Z–A',limit:5,page:3})).toEqual({
    filter:{page:3,per_page:5,sort:'title',direction:'DESC',q:'abc'},
    criteria:{tags:{value:['23'],modifier:'INCLUDES_ALL'},performers:{value:['23'],modifier:'INCLUDES_ALL'}}
  })
  expect(resolveRoute('#scenes/32').title).toBe('Scenes')
  expect(detailId('#scenes/%zz','#scenes')).toBeNull()
  expect(title({id:'1',paths:{},files:[],tags:[],performers:[]})).toBe('Scene 1')
  expect(()=>readResponse('ScenePage',{status:200,body:{data:{findScenes:{count:-1,scenes:[]}}}})).toThrow()
})

test('only matching same-origin native routes survive prefix rebasing',()=>{
  history.replaceState(null,'','/lab/plugin/smx/assets/index.html')
  for(const path of ['https://external.test/scene/2/stream','/scene/3/stream','/scene/2/preview','/graphql','data:,test'])
    expect(media('2','stream',path)).toBeUndefined()
  expect(media('2','stream','/scene/2/stream?apikey=private')).toBe(location.origin+'/lab/scene/2/stream')
})

test('aborts obsolete search and ignores late success, supports permission retry',async()=>{
  vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} })
  let finish!:(r:Response)=>void
  let pending:AbortSignal|undefined
  let n=0
  vi.stubGlobal('fetch',vi.fn(async (_url,init)=>{
    if(JSON.parse(init.body).query.startsWith('query Version')) return ok(version)
    if(++n===1) {
      pending=init.signal
      return new Promise<Response>(resolve=>finish=resolve)
    }
    return n===2?new Response(null,{status:403}):ok({findScenes:{count:0,scenes:[]}})
  }))
  const view=render(Scenes,{hash:'#scenes'})
  expect(view.getByText('Loading scenes…')).toBeTruthy()
  await waitFor(()=>expect(pending).toBeDefined())
  await fireEvent.input(view.getByRole('searchbox'),{target:{value:'solo'}})
  expect(pending!.aborted).toBe(true)
  await view.findByText(/Permission denied/)
  finish(ok({findScenes:{count:40,scenes:[]}}))
  await fireEvent.click(view.getByText('Retry'))
  await view.findByText('No scenes found.')
  expect(view.queryByText('40 results')).toBeNull()
})

test('invalid detail does not issue a request',()=>{
  vi.stubGlobal('fetch',vi.fn())
  const view=render(Scenes,{hash:'#scenes/%2F'})
  expect(view.getByText('Scene not found.')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

test('detail retries an HTTP error and distinguishes an empty file list',async()=>{
  vi.stubGlobal('scrollTo',vi.fn())
  let tries=0
  vi.stubGlobal('fetch',vi.fn(async (_url,init)=>{
    if(JSON.parse(init.body).query.startsWith('query Version')) return ok(version)
    if(!tries++) return new Response(null,{status:500})
    return ok({findScene:{id:'3',title:'',details:'',director:'',code:'',date:null,rating100:null,
      organized:false,urls:[],updated_at:'now',custom_fields:{},paths:{},files:[],tags:[],performers:[]}})
  }))
  const view=render(Scenes,{hash:'#scenes/3'})
  await view.findByText('Could not load scene.')
  await fireEvent.click(view.getByText('Retry'))
  await view.findByText('No video file available.')
  expect(view.container.querySelector('video')).toBeNull()
})
