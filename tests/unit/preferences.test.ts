import {describe,expect,test,vi} from 'vitest'
import {
  clonePreferenceValues,defaultPreferences,defaultPreferenceValues,parseNavOverride,parseSplitOverride,
  preferenceValuesEqual,preferredProfile,preferencesSchema
} from '../../src/core/preferences'
import {dashboardSectionsFor} from '../../src/ui/dashboard/config'
import {preferencesState,PreferencesConflict,PreferencesRetry,PreferencesUnavailable,PreferencesUnverified} from '../../src/adapters/stash/preferences'

describe('preference schema, defaults and precedence helpers',()=>{
  test('defaults cover bounded display, browse, tagging and ordered dashboard values',()=>{
    expect(defaultPreferences).toMatchObject({version:1,revision:0})
    expect(defaultPreferenceValues.display).toEqual({theme:'dark',density:'compact',navigation:'collapsed'})
    expect(defaultPreferenceValues.browse).toEqual({
      scene:{view:'grid',size:310},character:{view:'grid',size:250},tag:{view:'grid',size:170},
      category:{view:'grid',size:260},song:{view:'grid',size:180}
    })
    expect(defaultPreferenceValues.tagging).toEqual({profile:'quick',mode:'guided',playerShare:54})
    expect(dashboardSectionsFor(defaultPreferenceValues.dashboard).map(section=>section.kind))
      .toEqual(['resume','progress','contexts','identification','pending'])
    expect(dashboardSectionsFor(defaultPreferenceValues.dashboard).find(section=>section.kind==='pending'))
      .toMatchObject({limit:6,title:'Scenes needing review'})
    const custom=clonePreferenceValues()
    custom.dashboard=[custom.dashboard[4],custom.dashboard[0],custom.dashboard[2],custom.dashboard[1],custom.dashboard[3]]
    custom.dashboard[0].visible=false
    expect(dashboardSectionsFor(custom.dashboard).map(section=>section.kind))
      .toEqual(['resume','contexts','progress','identification'])
  })

  test('strict validation rejects unknown, invalid, missing and out-of-range values including extra preference domains',()=>{
    const base=defaultPreferences
    const bad=[
      {...base,version:2},{...base,extra:true},{...base,queue:{ids:[]}},
      {...base,values:{...base.values,extra:{}}},
      {...base,values:{...base.values,display:{...base.values.display,theme:'sepia'}}},
      {...base,values:{...base.values,browse:{...base.values.browse,song:{view:'list',size:301}}}},
      {...base,values:{...base.values,browse:{...base.values.browse,scene:{view:'grid',size:99}}}},
      {...base,values:{...base.values,tagging:{...base.values.tagging,mode:'other'}}},
      {...base,values:{...base.values,tagging:{...base.values.tagging,playerShare:34}}},
      {...base,values:{...base.values,tagging:{...base.values.tagging,profile:''}}},
      {...base,values:{...base.values,dashboard:base.values.dashboard.slice(0,4)}},
      {...base,values:{...base.values,dashboard:base.values.dashboard.map((row,index)=>index===1?{...row,kind:'resume'}:row)}},
      {...base,values:{...base.values,dashboard:base.values.dashboard.map((row,index)=>index===0?{...row,visible:1}:row)}},
      {...base,revision:-1},{...base,revision:Number.MAX_SAFE_INTEGER+1}
    ]
    for(const value of bad)expect(preferencesSchema.safeParse(value).success).toBe(false)
    expect(preferencesSchema.safeParse(JSON.parse(JSON.stringify(base))).success).toBe(true)
  })

  test('overrides, profile fallback and section equality stay deterministic without touching stored documents',()=>{
    expect(parseNavOverride('1')).toBe(true)
    expect(parseNavOverride('0')).toBe(false)
    expect(parseNavOverride('yes')).toBeUndefined()
    expect(parseNavOverride(null)).toBeUndefined()
    expect(parseSplitOverride('35')).toBe(35)
    expect(parseSplitOverride('65.5')).toBeUndefined()
    expect(parseSplitOverride('Nan')).toBeUndefined()
    expect(parseSplitOverride(null)).toBeUndefined()
    const profiles=[{id:'quick'},{id:'detailed'}]
    expect(preferredProfile('detailed',profiles)).toBe('detailed')
    expect(preferredProfile('missing',profiles)).toBe('quick')
    expect(preferredProfile('missing',[{id:'custom'}])).toBe('custom')
    expect(preferredProfile('missing',[])).toBe('quick')
    expect(preferenceValuesEqual(clonePreferenceValues(),defaultPreferenceValues)).toBe(true)
    expect(preferenceValuesEqual({...clonePreferenceValues(),tagging:{profile:'quick',mode:'guided',playerShare:55}},defaultPreferenceValues)).toBe(false)
    expect(JSON.stringify(defaultPreferences)).not.toMatch(/queue|draft|sceneId|cursor/)
  })
})

async function mockPreferences(options:{
  current?:unknown,commit?:{(value:any,expected:any):Promise<unknown>|unknown},readFails?:()=>boolean
}={}){
  let current:any=options.current??structuredClone(defaultPreferences)
  let commits=0
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const body=JSON.parse(String(init.body))
    const ok=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}})
    if(body.query.startsWith('query Version'))return ok({version:{version:'v0.32.1',hash:'297623e8a'},
      systemStatus:{appSchema:86,databaseSchema:86,databasePath:'lab'}})
    if(body.query.startsWith('mutation Operation')){
      const args=body.variables.args
      if(args.mode==='preferences.read'){
        if(options.readFails?.())return new Response('{}',{status:503})
        return ok({runPluginOperation:structuredClone(current)})
      }
      if(args.mode==='preferences.commit'){
        commits++
        const expected=JSON.parse(args.document)
        if(options.commit)return options.commit(expected,current)
        current=expected
        return ok({runPluginOperation:structuredClone(current)})
      }
    }
    throw Error('Unexpected request')
  })
  return {get current(){return current},set current(value){current=value},get commits(){return commits}}
}

test('preferences adapter verifies reads, writes, stale revision and malformed documents',async()=>{
  const backend=await mockPreferences()
  try {
    expect(await preferencesState(new AbortController().signal)).toEqual(defaultPreferences)
    const next=preferencesSchema.parse({...structuredClone(defaultPreferences),revision:1,
      values:{...structuredClone(defaultPreferences.values),display:{...defaultPreferences.values.display,theme:'light'}}})
    expect(await preferencesState(new AbortController().signal,next)).toEqual(next)
    expect(backend.current).toEqual(next)
    await expect(preferencesState(new AbortController().signal,{...next,revision:3})).rejects.toBeInstanceOf(PreferencesConflict)
    backend.current=preferencesSchema.parse({...structuredClone(defaultPreferences),revision:4})
    await expect(preferencesState(new AbortController().signal,next)).rejects.toBeInstanceOf(PreferencesConflict)
    backend.current={bad:true}
    await expect(preferencesState(new AbortController().signal)).rejects.toBeInstanceOf(PreferencesUnavailable)
  } finally {vi.unstubAllGlobals()}
})

test('preferences adapter separates retryable failure, lost verified response, conflict and unverified writes',async()=>{
  const retry=await mockPreferences({
    commit:()=>({status:503,body:null})
  })
  try {
    const next={...structuredClone(defaultPreferences),revision:1}
    await expect(preferencesState(new AbortController().signal,next)).rejects.toBeInstanceOf(PreferencesRetry)
    expect(retry.commits).toBe(1)
    expect(retry.current).toEqual(defaultPreferences)
  } finally {vi.unstubAllGlobals()}

  const lost=await mockPreferences({
    commit(expected,current){
      Object.assign(current,expected)
      return {status:503,body:null}
    }
  })
  try {
    const next={...structuredClone(defaultPreferences),revision:1}
    expect(await preferencesState(new AbortController().signal,next)).toEqual(next)
    expect(lost.commits).toBe(1)
  } finally {vi.unstubAllGlobals()}

  const conflict=await mockPreferences({
    commit(expected,current){
      Object.assign(current,{...expected,revision:expected.revision+1})
      return {status:503,body:null}
    }
  })
  try {
    await expect(preferencesState(new AbortController().signal,{...structuredClone(defaultPreferences),revision:1}))
      .rejects.toBeInstanceOf(PreferencesConflict)
  } finally {vi.unstubAllGlobals()}

  let reads=0
  const unverified=await mockPreferences({
    commit:()=>({status:503,body:null}),
    readFails:()=>reads++>0
  })
  try {
    await expect(preferencesState(new AbortController().signal,{...structuredClone(defaultPreferences),revision:1}))
      .rejects.toBeInstanceOf(PreferencesUnverified)
  } finally {vi.unstubAllGlobals()}
})
