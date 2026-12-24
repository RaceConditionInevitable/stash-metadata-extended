import {relationshipKeys} from '../../core/facts'
import {registrySchema,sceneSchema,type Registry,type Scene} from '../../core/model'
import {builtInConfig} from '../../core/questionnaire'
import {parseRules} from '../../core/rules/config'
import {compatibleSignatures,equal,type Category,type Journal,type Tag} from '../../core/taxonomy'
import {validateDomain} from '../../core/validate'
import type {adapter} from './probe'
import {pageVariables} from './scenes'

type API = ReturnType<typeof adapter>

export async function* usagePages(api:API) {
  let total:number|undefined, loaded=0, previous:bigint|undefined
  for(let page=1;;page++) {
    const {findScenes:batch}=await api('SearchPage',pageVariables({
      search:'',sort:'Newest ID',tags:[],performers:[],page,limit:40
    }))
    total??=batch.count
    if(batch.count!==total || batch.scenes.length!==Math.min(40,total-loaded))
      throw Error('Scene list changed. Reload and review.')
    for(const row of batch.scenes) {
      const id=BigInt(row.id)
      if(previous!==undefined && id>=previous) throw Error('Scene list order changed. Reload and review.')
      previous=id
    }
    loaded+=batch.scenes.length
    yield {rows:batch.scenes,loaded,total}
    if(loaded===total) return
  }
}

export function usageDocument(row:{id:string;files:{id:string}[];custom_fields:Record<string,unknown>},instance:string|null) {
  const raw=row.custom_fields['smx.scene.v1']
  if(raw===undefined) return null
  if(typeof raw!=='string') throw Error('Unsupported scene metadata')
  const doc=sceneSchema.parse(JSON.parse(raw))
  if(doc.sceneId!==row.id || doc.fileId!==row.files[0]?.id || (doc.instanceId && doc.instanceId!==instance))
    throw Error('Scene identity does not match')
  return doc
}

export function usedAssignments(doc:Scene,tag:Tag) {
  const native='native:'+tag.id
  const key=relationshipKeys(doc)(tag.id,tag.extension?.catalogKey??null)
  return doc.assignments.filter(f=>f.tagKey===native || f.tagKey===key)
}

export async function tagCatalog(api:API) {
  const {runPluginOperation}=await api('Operation',{plugin:'smx',args:{mode:'songs.read'}})
  return registrySchema.parse(runPluginOperation)
}

function contract(ext:Tag['extension']) {
  return ext?.signatures.map(({descriptionTemplate,roleDescriptions,perspectiveTemplates,slots,...signature})=>({
    ...signature,slots:slots.map(({label,...slot})=>slot)
  }))
}

export async function checkDefinitionImpact(api:API,writes:Journal['writes'],tags:Tag[],
  categories:Category[],instance:string) {
  const keep=new Set<string>()
  const edited=writes.filter(({before,after})=>before.extension &&
    (!equal(contract(before.extension),contract(after.extension)) || before.extension.catalogKey!==after.extension?.catalogKey))
  if(!edited.length) return keep
  const changed=edited.filter(({before,after})=>!compatibleSignatures(before.extension!.signatures,after.extension!.signatures) ||
    (before.extension!.catalogKey && before.extension!.catalogKey!==after.extension!.catalogKey))
  const libraryBefore=tags.map(tag=>edited.find(write=>write.after.id===tag.id)?.before??tag)
  let catalog:Registry|undefined
  if(changed.length) {
    for await(const {rows} of usagePages(api)) for(const row of rows) {
      let doc:Scene|null
      try {doc=usageDocument(row,instance)} catch {
        throw Error(`Cannot verify definition impact: scene #${row.id} has unreadable SMX metadata.`)
      }
      if(!doc) continue
      const affected:string[]=[]
      for(const {before,after} of changed) {
        const obsolete=before.extension!.catalogKey
        const mappingChanged=obsolete && obsolete!==after.extension!.catalogKey
        const references=usedAssignments(doc,before)
        if(mappingChanged && (references.length || doc.externalNativeTagKeys.includes(obsolete) ||
            doc.reviewStates.some(r=>r.status==='answered' && r.excludedTagKeys.includes(obsolete))))
          throw Error(`${before.name} is used in scene #${row.id}. Keep its existing mapping.`)
        if(references.length) affected.push(before.id)
      }
      if(!affected.length) continue
      catalog??=await tagCatalog(api)
      const roleKeys=relationshipKeys(doc)
      const old=new Map(libraryBefore.map(tag=>[tag.id,tag.extension]))
      const people=new Set(row.performers.map(p=>p.id))
      for(const c of doc.characters) if(c.performerId) people.add(c.performerId)
      for(const f of doc.assignments) for(const refs of Object.values(f.slots)) for(const ref of refs) {
        if(ref.type==='performer') people.add(ref.id)
      }
      for(const review of doc.reviewStates) if(review.entity.type==='performer') people.add(review.entity.id)
      // Check the whole scene; exclusivity and duplicate policies can depend on
      // other assignments. Use old revisions while checking the new contracts.
      const checked=validateDomain(doc,{
        instanceId:instance,sceneId:row.id,fileId:doc.fileId,durationSeconds:row.files[0]?.duration||undefined,
        performerIds:[...people],registry:catalog,definitions:{schema_version:1,definitions:tags.flatMap(tag=>{
          const ext=tag.extension
          return ext?[{
            key:roleKeys(tag.id,ext.catalogKey),displayName:tag.name,revision:old.get(tag.id)?.definitionRevision??ext.definitionRevision,
            primaryCategoryId:ext.primary??'uncategorized',secondaryCategoryIds:ext.secondary,
            nativeParentKey:null,signatures:ext.signatures
          }]:[]
        })}
      })
      if(!checked.ok) throw Error(`Incompatible definition for scene #${row.id}: ${checked.issues[0]?.code}. Keep the current contract or add another signature.`)
      for(const id of affected) keep.add(id)
    }
  }
  if(edited.every(({before,after})=>equal(contract(before.extension),contract(after.extension)))) return keep
  const {runPluginOperation}=await api('Operation',{plugin:'smx',args:{mode:'rules.read'}})
  const saved=runPluginOperation && typeof runPluginOperation==='object' && 'builtin' in runPluginOperation
    ? builtInConfig : runPluginOperation
  try {
    parseRules(saved,tags.flatMap(t=>t.extension?[{
      key:'native:'+t.id,displayName:t.name,revision:t.extension.definitionRevision,
      primaryCategoryId:t.extension.primary??'uncategorized',secondaryCategoryIds:t.extension.secondary,
      nativeParentKey:null,signatures:t.extension.signatures
    }]:[]),categories)
  } catch(error) {
    throw Error(`The proposed definition conflicts with saved administration configuration. ${String(error)}`)
  }
  return keep
}
