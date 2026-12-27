import {adapter} from './probe'
import {stashTransport} from './taxonomy'
import {preferencesSchema,type Preferences} from '../../core/preferences'
import {same} from '../../core/sync'

export class PreferencesUnavailable extends Error {}
export class PreferencesRetry extends Error {}
export class PreferencesConflict extends Error {}
export class PreferencesUnverified extends Error {}

function detail(error:unknown) {
  return error instanceof Error&&error.message?error.message:''
}

export async function preferencesState(signal:AbortSignal,next?:Preferences):Promise<Preferences> {
  const api=adapter(stashTransport(signal))
  await api('Version',{})
  const read=async():Promise<Preferences>=>{
    let raw:unknown
    try {
      raw=(await api('Operation',{plugin:'smx',args:{mode:'preferences.read'}})).runPluginOperation
    } catch(error) {
      const reason=detail(error)
      throw new PreferencesUnavailable('Saved preferences could not be read or validated'+(reason?': '+reason:'')+'. They were not changed.')
    }
    const parsed=preferencesSchema.safeParse(raw)
    if(!parsed.success) throw new PreferencesUnavailable('Saved preferences are invalid or unsupported. They were not changed.')
    return parsed.data
  }
  if(!next) return read()
  const expected=preferencesSchema.parse(next)
  const before=await read()
  if(expected.revision!==before.revision+1)
    throw new PreferencesConflict('Preferences changed elsewhere. Reload the saved values and review.')
  let value:unknown
  try {
    value=(await api('Operation',{plugin:'smx',args:{
      mode:'preferences.commit',document:JSON.stringify(expected)
    }})).runPluginOperation
  } catch(error) {
    let fresh:Preferences
    try {fresh=await read()}
    catch {throw new PreferencesUnverified('Preferences write could not be verified. Reload before retrying.')}
    if(same(fresh,expected)) return fresh
    if(same(fresh,before)) throw new PreferencesRetry('Preferences were not changed. Review and retry the saved preferences.')
    throw new PreferencesConflict('Preferences changed or could not be verified. Reload and review.')
  }
  if(value && typeof value==='object' && 'conflict' in value)
    throw new PreferencesConflict('Preferences changed elsewhere. Reload the saved values and review.')
  const parsed=preferencesSchema.safeParse(value)
  if(!parsed.success) throw new PreferencesUnverified('Preferences write could not be verified. Reload before retrying.')
  if(!same(parsed.data,expected)) throw new PreferencesUnverified('Preferences write could not be verified. Reload before retrying.')
  return parsed.data
}
