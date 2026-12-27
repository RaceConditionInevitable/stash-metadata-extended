import {getContext} from 'svelte'
import {defaultPreferences,type Preferences} from '../core/preferences'

export const navStorageKey='smx.nav.expanded'
export const splitStorageKey='smx.scene.split'

export type PreferencesStore={
  preferences:Preferences
  verified:boolean
  hasVerified:boolean
  loading:boolean
  settled:boolean
  error:string
  navOverride:boolean|undefined
  splitOverride:number|undefined
  storageAvailable:boolean
  retry:()=>Promise<void>
  applyVerified:(saved:Preferences)=>void
  setNavOverride:(value:boolean|undefined)=>void
  setSplitOverride:(value:number|undefined)=>void
  clearLocalOverrides:()=>void
}

export const preferencesContext=Symbol('smx.preferences')

const fallback:PreferencesStore={
  preferences:defaultPreferences,verified:true,hasVerified:true,loading:false,settled:true,error:'',
  navOverride:undefined,splitOverride:undefined,storageAvailable:false,
  retry:async()=>{},
  applyVerified:()=>{},
  setNavOverride:()=>{},
  setSplitOverride:()=>{},
  clearLocalOverrides:()=>{}
}

export function usePreferences(){
  return getContext<PreferencesStore>(preferencesContext)??fallback
}
