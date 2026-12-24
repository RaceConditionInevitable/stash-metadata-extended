import type { Assignment, EntityRef, Signature } from './model'

export function refKey(ref: EntityRef): string {
  return JSON.stringify([ref.type, ref.id])
}

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

// Only use with validated assignments. Roles retain their identities even when
// both roles accept the same entity type. Missing optional slots mean empty.
export function canonicalSlots(fact: Assignment, signature: Signature) {
  const entries = [...signature.slots].sort((a, b) => compare(a.id, b.id)).map(slot => {
    const refs = [...(fact.slots[slot.id] ?? [])]
    if (!slot.ordered) refs.sort((a, b) => compare(refKey(a), refKey(b)))
    return [slot.id, refs] as const
  })
  return Object.fromEntries(entries)
}

// Scoped to a single scene. Distinct repeatable events retain their own IDs.
export function factKey(fact: Assignment, signature: Signature): string {
  const roles = Object.entries(canonicalSlots(fact, signature))
    .map(([role, refs]) => [role, refs.map(refKey)])
  return JSON.stringify([fact.tagKey, fact.signatureId, roles])
}

const placeholder = /\{(other:)?([A-Za-z][A-Za-z0-9_-]*)\}/g

export function validTemplate(text: string, roles: ReadonlySet<string>) {
  const literals = text.replace(placeholder, (token, _, role: string) => roles.has(role) ? '' : token)
  return !/[{}]/.test(literals)
}

export type Perspective = {
  assignmentId: string
  slotId: string
  subject: EntityRef
  text: string
}

// Labels remain plain text. A label containing braces is never expanded again.
export function perspectives(
  fact: Assignment, signature: Signature, label: (ref: EntityRef) => string
): Perspective[] {
  const slots = canonicalSlots(fact, signature)
  const views: Perspective[] = []
  for (const [slotId, subjects] of Object.entries(slots)) {
    const template = signature.perspectiveTemplates[slotId]
    if (!template) continue
    for (const subject of subjects) {
      const text = template.replace(placeholder, (_, other, role: string) =>
        slots[role].filter(r => !other || refKey(r) !== refKey(subject)).map(label).join(', '))
      views.push({ assignmentId: fact.id, slotId, subject: { ...subject }, text })
    }
  }
  return views
}

const descriptionToken = /\{smx:(subject|peers|tag|role:([A-Za-z][A-Za-z0-9_-]*))\}/g

export function descriptionProblems(text:string, roles:ReadonlySet<string>, perspective:boolean) {
  const problems=new Set<string>()
  const rest=text.replace(descriptionToken,(token,kind:string,role:string|undefined)=>
    {
      if(role ? !roles.has(role) : kind!=='tag'&&!perspective) problems.add('Unavailable placeholder '+token)
      return ''
    })
  const remainder=rest.replace(/\{[^{}]+\}/g,token=>{problems.add('Unknown placeholder '+token);return ''})
  if(/[{}]/.test(remainder)) problems.add('Malformed placeholder: check the braces.')
  return [...problems]
}

export function validDescription(text:string, roles:ReadonlySet<string>, perspective:boolean) {
  return descriptionProblems(text,roles,perspective).length===0
}

// A missing optional role or peer makes the whole template inapplicable.
// Falling back avoids dangling phrases without interpreting arbitrary prose.
export function assignmentDescription(fact:Assignment, signature:Signature, tag:string,
  label:(ref:EntityRef)=>string, active?:{slotId:string;subject:EntityRef}) {
  const slots=canonicalSlots(fact,signature)
  const roles=new Set(signature.slots.map(slot=>slot.id))
  function render(template:string|undefined, perspective:boolean) {
    if(!template||!validDescription(template,roles,perspective)) return undefined
    let missing=false
    const result=template.replace(descriptionToken,(_token,kind:string,role:string|undefined)=>{
      const values=role ? slots[role].map(label) : kind==='tag' ? [tag] : kind==='subject' && active ? [label(active.subject)] :
        kind==='peers'&&active ? (slots[active.slotId]??[]).filter(r=>refKey(r)!==refKey(active.subject)).map(label):[]
      if(!values.length) missing=true
      return values.length>1?values.slice(0,-1).join(', ')+' and '+values.at(-1):values[0]??''
    })
    return missing?undefined:result
  }
  if(active && slots[active.slotId]?.some(ref=>refKey(ref)===refKey(active.subject))) {
    const text=render(signature.roleDescriptions?.[active.slotId],true)
    if(text) return text
    const legacy=perspectives(fact,signature,label).find(p=>p.slotId===active.slotId&&refKey(p.subject)===refKey(active.subject))
    if(legacy) return legacy.text
  }
  return render(signature.descriptionTemplate,false)??tag+' · '+signature.slots.map(slot=>
    slot.label+' — '+(slots[slot.id].map(label).join(', ')||'Empty')).join(' · ')
}
