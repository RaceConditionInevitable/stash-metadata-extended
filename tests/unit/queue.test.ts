import {expect,test} from 'vitest'
import {appendQueue,moveQueue,queueChanged,queueCurrent,removeQueue,replaceQueue,restartQueue,setQueueCursor,type QueuePosition} from '../../src/core/queue'

const base:QueuePosition={ids:['1','2','3'],cursor:1,profile:'quick'}

test('queue selections append in first-selected order and resume at the first appended item after end',()=>{
  expect(appendQueue(base,['3','4','4','5'],'detailed')).toEqual({ids:['1','2','3','4','5'],cursor:1,profile:'quick'})
  const ended={...base,cursor:3}
  expect(appendQueue(ended,['4'],'quick')).toEqual({ids:['1','2','3','4'],cursor:3,profile:'quick'})
  expect(appendQueue(ended,['2','3'],'quick')).toEqual({...ended})
  expect(appendQueue({ids:[],cursor:0,profile:'quick'},['7','8','7'],'detailed')).toEqual({ids:['7','8'],cursor:0,profile:'detailed'})
  expect(replaceQueue(['8','7','8'],'detailed')).toEqual({ids:['8','7'],cursor:0,profile:'detailed'})
})

test('moving rows retains the current scene by ID and keeps ended queues ended',()=>{
  expect(moveQueue(base,0,1)).toEqual({ids:['2','1','3'],cursor:0,profile:'quick'})
  expect(moveQueue(base,2,-1)).toEqual({ids:['1','3','2'],cursor:2,profile:'quick'})
  expect(moveQueue(base,0,-1)).toEqual(base)
  expect(moveQueue({...base,cursor:3},0,1)).toEqual({ids:['2','1','3'],cursor:3,profile:'quick'})
})

test('removing rows adjusts before/current/end positions deterministically',()=>{
  expect(removeQueue(base,0)).toEqual({ids:['2','3'],cursor:0,profile:'quick'})
  expect(removeQueue(base,1)).toEqual({ids:['1','3'],cursor:1,profile:'quick'})
  expect(removeQueue(base,2)).toEqual({ids:['1','2'],cursor:1,profile:'quick'})
  expect(removeQueue(base,1).cursor).toBe(1)
  expect(removeQueue({...base,cursor:2},1)).toEqual({ids:['1','3'],cursor:1,profile:'quick'})
  expect(removeQueue({...base,cursor:3},0)).toEqual({ids:['2','3'],cursor:2,profile:'quick'})
  expect(removeQueue({ids:['1'],cursor:0,profile:'quick'},0)).toEqual({ids:[],cursor:0,profile:'quick'})
  expect(removeQueue(base,9)).toEqual(base)
})

test('cursor, restart and changed helpers stay bounded and preserve identity',()=>{
  expect(setQueueCursor(base,3)).toEqual({...base,cursor:3})
  expect(setQueueCursor(base,99).cursor).toBe(3)
  expect(setQueueCursor(base,-3).cursor).toBe(0)
  expect(queueCurrent(base)).toBe('2')
  expect(queueCurrent({...base,cursor:3})).toBeUndefined()
  expect(restartQueue({...base,cursor:3})).toEqual({...base,cursor:0})
  expect(queueChanged(base,{...base,cursor:0})).toBe(true)
  expect(queueChanged(base,{...base})).toBe(false)
})

test('reapplying staged order and removals preserves external additions and ends at the saved end',async()=>{
  const {reapplyQueueDraft}=await import('../../src/core/queue')
  const base={ids:['1','2','3','4'],cursor:1,profile:'quick'}
  const fresh={ids:['1','2','3','4','5'],cursor:3,profile:'detailed'}
  const staged={ids:['4','1','3'],cursor:1,profile:'quick'}
  expect(reapplyQueueDraft(base,fresh,staged)).toEqual({ids:['4','1','3','5'],cursor:1,profile:'detailed'})
  expect(reapplyQueueDraft(base,{...fresh,cursor:5},{...staged,cursor:3}))
    .toEqual({ids:['4','1','3','5'],cursor:4,profile:'detailed'})
  expect(reapplyQueueDraft(base,{ids:['2','3','4','5'],cursor:4,profile:'quick'},staged))
    .toEqual({ids:['4','3','5'],cursor:1,profile:'quick'})
})

test('queue writes reject a stale revision before attempting a commit',async()=>{
  const {vi}=await import('vitest')
  const {queueState,QueueWriteConflict}=await import('../../src/adapters/stash/queue')
  let commits=0
  const current={version:1 as const,revision:2,profile:'quick',ids:['1','2'],cursor:1}
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const {query}=JSON.parse(String(init.body))
    const ok=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}})
    if(query.startsWith('query Version')) return ok({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(query.startsWith('mutation Operation')){
      const args=JSON.parse(String(init.body)).variables.args
      if(args.mode==='queue.read')return ok({runPluginOperation:current})
      if(args.mode==='queue.commit'){commits++;return ok({runPluginOperation:{conflict:true}})}
    }
    throw Error('Unexpected request')
  })
  try {
    await expect(queueState(new AbortController().signal,{...current,revision:2,cursor:0}))
      .rejects.toBeInstanceOf(QueueWriteConflict)
    expect(commits).toBe(0)
  } finally {vi.unstubAllGlobals()}
})
