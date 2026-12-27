import {z} from 'zod'

export const preferenceThemes = ['dark','light'] as const
export const preferenceDensities = ['compact','comfortable'] as const
export const preferenceNavigations = ['collapsed','expanded'] as const
export const browseKinds = ['scene','character','tag','category','song'] as const
export const preferenceDashboards = ['resume','progress','contexts','identification','pending'] as const
export type BrowseKind = typeof browseKinds[number]
export type PreferenceTheme = typeof preferenceThemes[number]
export type PreferenceDensity = typeof preferenceDensities[number]
export type PreferenceNavigation = typeof preferenceNavigations[number]
export type PreferenceDashboardKind = typeof preferenceDashboards[number]

export const browseBounds:Record<BrowseKind,{min:number,max:number}> = {
  scene:{min:100,max:460},character:{min:100,max:460},tag:{min:100,max:460},
  category:{min:100,max:460},song:{min:100,max:300}
}
const browseRange=(kind:BrowseKind)=>z.int().min(browseBounds[kind].min).max(browseBounds[kind].max)
const browseDefault=(kind:BrowseKind)=>z.strictObject({
  view:z.enum(['grid','list']),
  size:browseRange(kind)
})
const dashboardPreference=z.strictObject({
  kind:z.enum(preferenceDashboards),
  visible:z.boolean()
})

export const preferenceValuesSchema=z.strictObject({
  display:z.strictObject({
    theme:z.enum(preferenceThemes),
    density:z.enum(preferenceDensities),
    navigation:z.enum(preferenceNavigations)
  }),
  browse:z.strictObject({
    scene:browseDefault('scene'),
    character:browseDefault('character'),
    tag:browseDefault('tag'),
    category:browseDefault('category'),
    song:browseDefault('song')
  }),
  tagging:z.strictObject({
    profile:z.string().min(1).max(512),
    mode:z.enum(['guided','free-form']),
    playerShare:z.int().min(35).max(65)
  }),
  dashboard:z.array(dashboardPreference).length(5).refine(items=>
    new Set(items.map(item=>item.kind)).size===preferenceDashboards.length,
    'Dashboard preferences must contain each section once')
})

function utf8Length(value:string) {
  let bytes=0
  for(let index=0;index<value.length;index++){
    const code=value.charCodeAt(index)
    if(code<0x80)bytes++
    else if(code<0x800)bytes+=2
    else if(code>=0xd800&&code<=0xdbff){
      const next=value.charCodeAt(index+1)
      if(next>=0xdc00&&next<=0xdfff){bytes+=4;index++}
      else bytes+=3
    } else bytes+=3
  }
  return bytes
}

export const preferencesSchema=z.strictObject({
  version:z.literal(1),
  revision:z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  values:preferenceValuesSchema
}).refine(document=>utf8Length(JSON.stringify(document))<=16*1024,'Preferences document exceeds 16 KiB')

export type PreferenceValues=z.infer<typeof preferenceValuesSchema>
export type Preferences=z.infer<typeof preferencesSchema>

export const defaultPreferenceValues:PreferenceValues=preferenceValuesSchema.parse({
  display:{theme:'dark',density:'compact',navigation:'collapsed'},
  browse:{
    scene:{view:'grid',size:310},
    character:{view:'grid',size:250},
    tag:{view:'grid',size:170},
    category:{view:'grid',size:260},
    song:{view:'grid',size:180}
  },
  tagging:{profile:'quick',mode:'guided',playerShare:54},
  dashboard:[
    {kind:'resume',visible:true},
    {kind:'progress',visible:true},
    {kind:'contexts',visible:true},
    {kind:'identification',visible:true},
    {kind:'pending',visible:true}
  ]
})

export const defaultPreferences:Preferences=preferencesSchema.parse({
  version:1,revision:0,values:defaultPreferenceValues
})

export function clonePreferenceValues(values:PreferenceValues=defaultPreferenceValues):PreferenceValues {
  return JSON.parse(JSON.stringify(values)) as PreferenceValues
}

export function clonePreferences(values:Preferences=defaultPreferences):Preferences {
  return JSON.parse(JSON.stringify(values)) as Preferences
}

export function preferenceValuesEqual(a:PreferenceValues,b:PreferenceValues) {
  return JSON.stringify(a)===JSON.stringify(b)
}

export function preferredProfile(preferred:string,profiles:readonly {id:string}[]) {
  if(profiles.some(profile=>profile.id===preferred))return preferred
  if(profiles.some(profile=>profile.id==='quick'))return 'quick'
  return profiles[0]?.id??'quick'
}

export function parseNavOverride(raw:string|null) {
  return raw==='1'?true:raw==='0'?false:undefined
}

export function parseSplitOverride(raw:string|null) {
  if(raw===null||raw.trim()==='')return undefined
  const value=Number(raw)
  return Number.isFinite(value)&&value>=35&&value<=65?value:undefined
}
