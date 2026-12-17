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
