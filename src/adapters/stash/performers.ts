import { z } from 'zod'
import { performerExtensionSchema, performerField, readPerformerExtension, type PerformerExtension } from '../../core/identity'
import { equal as same, registrySchema } from '../../core/taxonomy'
import { genders, normalizeGender } from '../../core/gender'
import { adapter, ApiError, type PerformerProfile, type Request, type Wire } from './probe'
import type { PerformerUpdateInput } from './generated'
import { stashTransport } from './taxonomy'

const receipt = 'smx.performer.creation.v1'
const nativeId = z.string().regex(/^[1-9]\d*$/)
const pageSize = 40
const gender = z.enum(Object.keys(genders) as [keyof typeof genders,...(keyof typeof genders)[]])
const editable = z.strictObject({
  name:z.string().trim().min(1), alias_list:z.string().trim().min(1).array(),
  gender:gender.nullable(), details:z.string(), tag_ids:nativeId.array()
})
export type ProfileFields = z.infer<typeof editable>

export function profileFields(person:PerformerProfile):ProfileFields {
  return {name:person.name,alias_list:person.alias_list,gender:normalizeGender(person.gender)??null,
    details:person.details??'',tag_ids:person.tags.map(t=>t.id).sort()}
}

export function performerRepository(signal:AbortSignal, send:(request:Request)=>Promise<Wire> = stashTransport(signal)) {
  const api=adapter(send)
  let version:ReturnType<typeof api<'Version'>>|undefined
  const ready=()=>version??=api('Version',{})
  async function get(id:string) {
    await ready()
    const {findPerformer}=await api('PerformerProfile',{id:nativeId.parse(id)})
    if(findPerformer&&findPerformer.id!==id) throw Error('Unexpected performer.')
    return findPerformer
  }
  async function requireProfile(id:string) {
    const profile=await get(id)
    if(!profile) throw Error('This global character no longer exists.')
    return profile
  }
  async function instance() {
    await ready()
    const result=await api('Operation',{plugin:'smx',args:{mode:'taxonomy.read'}})
    return registrySchema.parse(result.runPluginOperation).instanceId
  }
  async function extension(person:PerformerProfile) {
    const raw=person.custom_fields[performerField]
    return raw===undefined?null:readPerformerExtension(raw,person.id,await instance())
  }
  async function page(number:number,ids?:string[]) {
    await ready()
    return (await api('PerformerLibrary',{filter:{page:number,per_page:pageSize,sort:'id',direction:'ASC'},ids})).findPerformers
  }
  async function all() {
    const people:PerformerProfile[]=[]
    let total:number|undefined
    let previous=0n
    for(let n=1;;n++) {
      const {count,performers}=await page(n)
      total??=count
      if(count!==total||performers.length!==Math.min(pageSize,total-people.length)) throw Error('Performer list changed.')
      for(const person of performers) {
        const id=BigInt(person.id)
        if(id<=previous) throw Error('Performer list changed.')
        previous=id
        people.push(person)
      }
      if(people.length===total) return people
    }
  }
  async function profiles(ids:readonly string[]) {
    const unique=[...new Set(ids)].filter(id=>nativeId.safeParse(id).success)
    const found:PerformerProfile[]=[]
    for(let offset=0;offset<unique.length;offset+=pageSize) {
      const batch=unique.slice(offset,offset+pageSize)
      let performers:PerformerProfile[]
      try {({performers}=await page(1,batch))}
      catch(error) {
        // The pinned Stash rejects a whole IDs query when any ID was deleted.
        // The single-record query returns null for that ID.
        if(!(error instanceof ApiError)||error.message!=='PerformerLibrary GraphQL errors')throw error
        performers=[]
        for(const id of batch) {
          const person=await get(id)
          if(person)performers.push(person)
        }
      }
      if(performers.some(p=>!batch.includes(p.id))||new Set(performers.map(p=>p.id)).size!==performers.length)
        throw Error('Unexpected performer lookup result.')
      found.push(...performers)
    }
    return found
  }
  async function recoverCreation(token:string) {
    await ready()
    z.uuid().parse(token)
    const {findPerformers:{count,performers}}=await api('PerformerLibrary',{
      filter:{page:1,per_page:2},criteria:{custom_fields:[{field:receipt,modifier:'EQUALS',value:[token]}]}
    })
    if(count!==performers.length||count>1||performers.some(p=>p.custom_fields[receipt]!==token))
      throw Error('Cannot safely resolve the performer creation.')
    return performers[0]??null
  }
  async function checkNewName(name:string) {
    await ready()
    const {findPerformers}=await api('PerformerLibrary',{
      filter:{page:1,per_page:1},criteria:{name:{modifier:'EQUALS',value:name}}
    })
    if(findPerformers.count) throw Error('A native performer already has that name. Select the existing record or use a different name.')
  }
  async function create(fields:ProfileFields,token:string) {
    const input=editable.parse(fields)
    const prior=await recoverCreation(token)
    if(prior) return prior
    let id:string|undefined
    try {id=(await api('PerformerCreate',{input:{...input,custom_fields:{[receipt]:token}}})).performerCreate.id}
    catch { /* The mutation may have succeeded. Find its exact native receipt. */ }
    const actual=id ? await requireProfile(id) : await recoverCreation(token)
    if(!actual||actual.custom_fields[receipt]!==token)
      throw Error('Creation could not be verified. Check the pending creation before trying again.')
    if(!same(profileFields(actual),{...input,tag_ids:[...input.tag_ids].sort()}))
      throw Error('The performer was created but its fields differ. Check the pending creation.')
    return actual
  }
  async function save(before:PerformerProfile,fields:ProfileFields,
    options:{extension?:PerformerExtension|null,image?:string}={}) {
    const desired=editable.parse(fields)
    desired.tag_ids.sort()
    const previous=profileFields(before)
    const previousExtension=await extension(before)
    const {image}=options
    const changed:Partial<ProfileFields>={}
    const change=<K extends keyof ProfileFields>(key:K)=>{
      if(!same(previous[key],desired[key])) changed[key]=desired[key]
    }
    for(const key of Object.keys(desired) as (keyof ProfileFields)[]) change(key)
    const patch:PerformerUpdateInput={id:before.id,...changed}
    const expectedFields={...before.custom_fields}
    if(options.extension!==undefined) {
      if(options.extension===null) {
        if(previousExtension) patch.custom_fields={remove:[performerField]}
        delete expectedFields[performerField]
      } else {
        const next=performerExtensionSchema.parse(options.extension)
        if(next.performerId!==before.id||next.instanceId!==await instance()||next.revision!==(previousExtension?.revision??0)+1)
          throw Error('Invalid performer extension revision or scope.')
        const raw=JSON.stringify(next)
        expectedFields[performerField]=raw
        patch.custom_fields={partial:{[performerField]:raw}}
      }
    }
    if(image!==undefined) patch.image=z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/).max(1_500_030).parse(image)
    const current=await requireProfile(before.id)
    // Scene counts are independent of the global profile.
    const snapshot=(row:PerformerProfile)=>({...row,scene_count:undefined})
    if(!same(snapshot(current),snapshot(before))) throw Error('The global character changed. Reload and review.')
    if(Object.keys(patch).length===1) return current
    try {await api('PerformerWrite',{input:patch})} catch { /* Verify uncertain writes before offering another save. */ }
    const after=await requireProfile(before.id)
    if(!same(profileFields(after),desired)||!same(expectedFields,after.custom_fields)||
      (!image&&before.image_path?.split('?')[0]!==after.image_path?.split('?')[0]))
      throw Error('Global character update could not be verified. Reload and compare before retrying.')
    await extension(after)
    if(image) {
      const url=new URL('../../../performer/'+before.id+'/image',location.href)
      url.searchParams.set('t',String(Date.now()))
      const response=await fetch(url,{signal,credentials:'same-origin',redirect:'error',cache:'no-store'})
      const expected=atob(image.slice(image.indexOf(',')+1))
      const actual=new Uint8Array(await response.arrayBuffer())
      if(!response.ok||actual.length!==expected.length||actual.some((byte,i)=>byte!==expected.charCodeAt(i)))
        throw Error('Portrait update could not be verified. Reload and compare before retrying.')
    }
    return after
  }
  return {get,all,profiles,extension,checkNewName,create,recoverCreation,save}
}
