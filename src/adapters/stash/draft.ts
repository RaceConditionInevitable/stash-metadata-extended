import {z} from 'zod'
import {sceneSchema} from '../../core/model'
import {metadataSchema} from '../../core/sceneEdit'
import {profileRevision} from '../../core/questionnaire'
import {safeSceneUrl,type EditSession} from './sceneEdit'

const id=z.string().regex(/^[1-9]\d*$/)
const person=z.object({id,name:z.string()})
const recovery=z.strictObject({
  version:z.literal(1),revision:z.int().nonnegative(),base:z.string(),
  profile:z.string().min(1),cursor:z.string(),draft:sceneSchema,metadata:metadataSchema,
  restore:z.array(id),people:z.array(person),
  uploads:z.array(z.object({key:z.string().regex(/^png:[a-f0-9]{64}$/),data:z.string().max(1500000)})),
  tagEdits:z.object({add:z.array(person.extend({revision:z.int(),stamp:z.string()})),remove:z.array(id)})
})
type Copy=z.infer<typeof recovery>
const key=(scene:string)=>'smx.recovery.'+location.pathname+'.'+scene

export function forget(scene:string) {
  sessionStorage.removeItem(key(scene))
}
export function cache(copy:Omit<Copy,'version'|'revision'>,revision=profileRevision) {
  if(copy.metadata.urls.some(url=>!safeSceneUrl(url))) throw Error('Invalid URL')
  const snapshot=recovery.parse({...copy,version:1,revision})
  sessionStorage.setItem(key(copy.draft.sceneId),JSON.stringify(snapshot))
}

export class ProfileChanged extends Error {}

export function recover(session:EditSession,migrate=false,revision=profileRevision) {
  const raw=sessionStorage.getItem(key(session.draft.sceneId))
  if(!raw) return
  const copy=recovery.parse(JSON.parse(raw))
  const draft=copy.draft, original=session.draft
  if(copy.base!==session.baseline || draft.sceneId!==original.sceneId || draft.fileId!==original.fileId ||
    draft.revision!==original.revision) throw Error('Stale draft')
  if(copy.revision>revision) throw Error('Unsupported newer profile')
  if(copy.revision<revision) {
    if(!migrate) throw new ProfileChanged()
    // Keep every answer, even when the new profile no longer visits it.
    copy.cursor=''
    copy.revision=revision
  }
  // An uninitialized registry gets a fresh proposed ID on each open.
  draft.instanceId=original.instanceId
  return copy
}

export function hasRecovery(scene:string) {
  try {return sessionStorage.getItem(key(scene))!==null}
  catch {return false}
}
export function exportDraft(scene:string) {
  const raw=sessionStorage.getItem(key(scene))
  if(!raw) return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  link.download='smx-draft-'+scene+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

// Recovery is scoped to the current tab and plugin prefix. Authoring can
// inspect references without loading or modifying the recovered metadata.
export function draftSummaries() {
  const prefix=key('')
  return Object.keys(sessionStorage).filter(k=>k.startsWith(prefix)).map(k=>{
    try {
      const copy=recovery.parse(JSON.parse(sessionStorage.getItem(k)!))
      return {scene:copy.draft.sceneId,profile:copy.profile,revision:copy.revision,
        answers:copy.draft.reviewStates.length,valid:true as const}
    } catch {return {scene:k.slice(prefix.length),valid:false as const}}
  })
}
