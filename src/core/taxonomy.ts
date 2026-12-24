import { z } from 'zod'
import { signature, type Definition } from './model'
import { validTemplate, validDescription } from './relationships'

const id = z.string().regex(/\S/)
const membership = {primary:id.nullable(), secondary:z.array(id)}
export const categorySchema = z.strictObject({
  id, label:id, description:z.string(), artwork:id.nullable(),
  kind:z.enum(['branch','leaf']), order:z.int(), ...membership
})
export type Category = z.infer<typeof categorySchema>
export const extensionSchema = z.strictObject({
  version:z.literal(1), instanceId:z.uuid(), tagId:id, revision:z.int().positive(),
  definitionRevision:z.int().positive(), catalogKey:id.nullable(), artwork:id.nullable(),
  ...membership, signatures:z.array(signature).min(1)
})
export type Extension = z.infer<typeof extensionSchema>
export const tagSchema = z.strictObject({
  id, nativeImage:z.boolean().optional(), name:id, description:z.string().nullable(), parents:z.array(id), stamp:id,
  extension:extensionSchema.nullable()
})
export type Tag = z.infer<typeof tagSchema>
const categories = z.array(categorySchema)
const journalSchema = z.strictObject({
  id:z.uuid(), categories, writes:z.array(z.strictObject({before:tagSchema,after:tagSchema})).min(1)
})
export const registrySchema = z.strictObject({
  version:z.literal(1), revision:z.int().nonnegative(), instanceId:z.uuid().nullable(),
  categories, pending:journalSchema.nullable()
})
export type Registry = z.infer<typeof registrySchema>
export type Library = {categories:Category[],tags:Tag[]}
export type Snapshot = Library & {registry:Registry}
export type Journal = z.infer<typeof journalSchema>
function canonicalJSON(value:unknown) {
  return JSON.stringify(value,(_key,entry:unknown)=>{
    if(!entry || typeof entry!=='object' || Array.isArray(entry)) return entry
    // The Stash helper transport can reorder JSON object keys, including
    // template maps keyed by role. Array order still carries meaning.
    return Object.fromEntries(Object.entries(entry).sort(([a],[b])=>a<b?-1:a>b?1:0))
  })
}
export const equal = (a:unknown,b:unknown) => canonicalJSON(a)===canonicalJSON(b)

// An existing assignment retains its revision through wording, labels and
// extensions of its contract. Compare only properties that affect facts.
export function compatibleSignatures(before:Extension['signatures'],after:Extension['signatures']) {
  return before.every(old=>{
    const next=after.find(s=>s.id===old.id)
    if(!next || old.distinctBy!==next.distinctBy || (old.repeatable&&!next.repeatable) ||
      (old.allowSameEntityAcrossSlots&&!next.allowSameEntityAcrossSlots) ||
      (old.intervalPolicy!==next.intervalPolicy&&next.intervalPolicy!=='optional')) return false
    return old.slots.every(slot=>{
      const target=next.slots.find(s=>s.id===slot.id)
      return !!target && target.min<=slot.min && (target.max===null || (slot.max!==null&&target.max>=slot.max)) &&
        slot.allowedTypes.every(type=>target.allowedTypes.includes(type)) && slot.ordered===target.ordered &&
        (!slot.allowDuplicates||target.allowDuplicates) &&
        (!target.exclusiveGroup||target.exclusiveGroup===slot.exclusiveGroup)
    }) && next.slots.every(slot=>slot.min===0 || old.slots.some(s=>s.id===slot.id))
  })
}
export const links = (row:Pick<Category,'primary'|'secondary'>) =>
  row.primary===null ? row.secondary : [row.primary,...row.secondary]

// Availability is computed from compatible canonical tags, including both
// membership paths. Walk upwards once so empty branches stay visible but
// cannot be selected, even in arbitrarily deep taxonomies.
export function compatibleCategories(categories:Pick<Category,'id'|'primary'|'secondary'>[],
  definitions:Pick<Definition,'key'|'primaryCategoryId'|'secondaryCategoryIds'>[],eligible:ReadonlySet<string>,includeDescendants=true) {
  const available=new Set<string>()
  const byId=new Map(categories.map(c=>[c.id,c]))
  for(const d of definitions) if(eligible.has(d.key)) {
    available.add(d.primaryCategoryId)
    for(const id of d.secondaryCategoryIds) available.add(id)
  }
  if(includeDescendants) for(const id of available) {
    const row=byId.get(id)
    if(row) for(const parent of links(row)) available.add(parent)
  }
  return available
}

export function newExtension(instanceId:string, tagId:string):Extension {
  return extensionSchema.parse({version:1,instanceId,tagId,revision:1,definitionRevision:1,
    catalogKey:null,artwork:null,primary:null,secondary:[],
    signatures:[{id:'scene',slots:[{id:'target',label:'Target',allowedTypes:['scene'],min:1,max:1}]}]})
}

function requireUnique(values:string[],what:string) {
  if(new Set(values).size!==values.length) throw Error('Duplicate '+what)
}

function validateSignatures(ext:Extension) {
  requireUnique(ext.signatures.map(s=>s.id),'signature ID')
  for(const s of ext.signatures) {
    const roles=s.slots.map(slot=>slot.id)
    requireUnique(roles,'slot ID')
    for(const slot of s.slots) {
      requireUnique(slot.allowedTypes,'entity type')
      if(slot.max!==null && slot.min>slot.max) throw Error('Minimum exceeds maximum for '+slot.id)
    }
    if(s.descriptionTemplate&&!validDescription(s.descriptionTemplate,new Set(roles),false)) throw Error('Invalid default description')
    for(const [role,template] of Object.entries(s.roleDescriptions??{})) {
      if(!roles.includes(role)||!validDescription(template,new Set(roles),true)) throw Error('Invalid description for '+role)
    }
    for(const [role,template] of Object.entries(s.perspectiveTemplates)) {
      if(!roles.includes(role) || !validTemplate(template,new Set(roles))) throw Error('Invalid template for '+role)
    }
  }
}

export function indexLibrary(data:Library,instance:string|null,paths:ReadonlySet<string>) {
  const rows=categories.parse(data.categories)
  const tags=tagSchema.array().parse(data.tags)
  requireUnique(rows.map(c=>c.id),'category ID')
  requireUnique(tags.map(t=>t.id),'native tag ID')
  const byId=new Map(rows.map(c=>[c.id,c]))
  const children=new Map(rows.map(c=>[c.id,[] as Category[]]))
  const members=new Map(rows.map(c=>[c.id,new Set<string>()]))
  const incoming=new Map<string,number>()
  const queue:Category[]=[]
  function check(row:Category|Extension) {
    if(row.artwork && !paths.has(row.artwork) && !/^png:[a-f0-9]{64}$/.test(row.artwork)) throw Error('Unknown artwork reference')
    requireUnique(links(row),'membership or parent link')
    if(!row.primary && row.secondary.length) throw Error('Choose a primary before adding secondary links')
  }
  for(const row of rows) {
    check(row)
    const parents=links(row)
    incoming.set(row.id,parents.length)
    if(!parents.length) queue.push(row)
    for(const parent of parents) {
      const owner=byId.get(parent)
      if(!owner) throw Error('Missing parent for '+row.label)
      if(owner.kind!=='branch') throw Error('Only branches can contain categories: '+owner.label)
      children.get(parent)!.push(row)
    }
  }
  // Iterative topological order covers secondary links and arbitrarily deep chains.
  for(const parent of queue) {
    for(const child of children.get(parent.id)!) {
      const remaining=incoming.get(child.id)!-1
      incoming.set(child.id,remaining)
      if(!remaining) queue.push(child)
    }
  }
  if(queue.length!==rows.length) throw Error('Category cycle detected. Review all parent links.')
  const mappings=new Map<string,string>()
  for(const tag of tags) {
    const ext=tag.extension
    if(!ext) continue
    check(ext)
    if(ext.instanceId!==instance || ext.tagId!==tag.id) throw Error('Foreign tag extension: '+tag.name)
    validateSignatures(ext)
    if(ext.catalogKey) {
      if(!paths.has(ext.catalogKey)) throw Error('Missing catalog key: '+ext.catalogKey)
      if(mappings.has(ext.catalogKey)) throw Error('Catalog path already mapped: '+ext.catalogKey)
      mappings.set(ext.catalogKey,tag.id)
    }
    for(const leaf of links(ext)) {
      const target=byId.get(leaf)
      if(!target || target.kind!=='leaf') throw Error('Every membership must target a leaf: '+tag.name)
      // All paths terminate at a leaf. A parentless leaf is the only one-node path.
      if(!target.primary) throw Error('Every tag path needs two category levels: '+target.label)
      members.get(leaf)!.add(tag.id)
    }
  }
  for(const row of queue.reverse()) {
    for(const parent of links(row)) {
      for(const tag of members.get(row.id)!) members.get(parent)!.add(tag)
    }
  }
  function trail(key:string) {
    const path:Category[]=[]
    for(let row=byId.get(key);row;row=row.primary?byId.get(row.primary):undefined) path.push(row)
    return path.reverse()
  }
  return {byId,children,members,mappings,trail}
}

// A partially written swap may temporarily show the same path on two native tags.
// Only recovery is available then. Validate the original paths until the final check.
export function indexSnapshot(data:Snapshot,paths:ReadonlySet<string>) {
  const {pending,instanceId}=data.registry
  if(!pending) return indexLibrary(data,instanceId,paths)
  const prior=new Map(pending.writes.map(w=>[w.before.id,w.before.extension?.catalogKey??null]))
  const tags=data.tags.map(t=>t.extension && prior.has(t.id)?
    {...t,extension:{...t.extension,catalogKey:prior.get(t.id)!}}:t)
  return indexLibrary({categories:data.categories,tags},instanceId,paths)
}

export type CategoryEdit = {type:'category',value:Category,remove:boolean,relocate:string|null}
export type Edit = {type:'create',value:Tag} | CategoryEdit | {type:'tags',values:Tag[]}

function relocate<T extends Pick<Category,'primary'|'secondary'>>(row:T,from:string,to:string|null):T {
  if(!links(row).includes(from)) return row
  if(!to || to===from) throw Error('Choose a relocation target for existing links')
  const primary=row.primary===from?to:row.primary
  const secondary=[...new Set(row.secondary.map(key=>key===from?to:key))].filter(key=>key!==primary)
  return {...row,primary,secondary}
}

export function plan(base:Library, edit:Edit, instance:string, paths:ReadonlySet<string>) {
  let categories=base.categories.slice()
  let tags=base.tags.slice()
  if(edit.type==='create') {
    const tag=tagSchema.parse({...edit.value,name:edit.value.name.trim()})
    if(!tag.extension || tag.parents.length) throw Error('Invalid new tag')
    if(tags.some(t=>t.name.trim().toLowerCase()===tag.name.toLowerCase()))
      throw Error('This tag name already exists. Edit the existing tag or choose another name.')
    indexLibrary({categories,tags:[...tags,tag]},instance,paths)
    return {categories,tags,writes:[] as Journal['writes'],changes:[] as Category[],
      removed:[] as Category[],migrations:[] as string[],create:tag}
  }
  if(edit.type==='category') {
    const {value,remove,relocate:target}=edit
    const old=categories.find(c=>c.id===value.id)
    if(remove && !old) throw Error('Missing category')
    categories=categories.filter(c=>c.id!==value.id)
    if(old && (remove || old.kind!==value.kind)) {
      categories=categories.map(c=>relocate(c,old.id,target))
      tags=tags.map(t=>t.extension?{...t,extension:relocate(t.extension,old.id,target)}:t)
    }
    if(!remove) categories.push(value)
  } else {
    requireUnique(edit.values.map(t=>t.id),'tag edit')
    const edits=new Map(edit.values.map(t=>[t.id,t]))
    tags=tags.map(tag=>{
      const proposed=edits.get(tag.id)
      if(!proposed) return tag
      edits.delete(tag.id)
      if(tag.stamp!==proposed.stamp || !equal(tag.parents,proposed.parents) || !proposed.extension)
        throw Error('Native tag identity or parents changed')
      return proposed
    })
    if(edits.size) throw Error('Missing native tag')
  }
  const writes:Journal['writes']=[]
  const migrations:string[]=[]
  tags=tags.map((tag,i)=>{
    const before=base.tags[i]
    if(equal(tag,before)) return tag
    const old=before.extension, next=tag.extension!
    if(old && (old.revision!==next.revision || old.definitionRevision!==next.definitionRevision))
      throw Error('Stale definition revision for '+tag.name)
    const incompatible=old && !compatibleSignatures(old.signatures,next.signatures)
    if(incompatible || (old?.catalogKey && old.catalogKey!==next.catalogKey)) migrations.push(tag.name)
    const artworkChanged=(old?.artwork??null)!==next.artwork
    const after=tagSchema.parse({...tag,...(artworkChanged && {nativeImage:!!next.artwork}),extension:{...next,revision:(old?.revision??0)+1,
      definitionRevision:old?old.definitionRevision+(incompatible?1:0):1}})
    writes.push({before,after})
    return after
  })
  const index=indexLibrary({categories,tags},instance,paths)
  const oldRows=new Map(base.categories.map(c=>[c.id,c]))
  const changes=categories.filter(c=>!equal(c,oldRows.get(c.id)))
  const removed=base.categories.filter(c=>!index.byId.has(c.id))
  if(!changes.length && !removed.length && !writes.length) throw Error('No changes to save')
  return {categories,tags,writes,changes,removed,migrations,create:null}
}
