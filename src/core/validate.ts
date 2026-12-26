import { z } from 'zod'
import {
  contextSchema, sceneSchema, type Assignment, type Context, type EntityRef,
  type EntityType, type Scene, type Signature
} from './model.ts'
import { canonicalSlots, factKey, refKey, validTemplate, validDescription } from './relationships.ts'
import { timingOf } from './time.ts'
import { duplicatePerformers, participantIdentity } from './identity.ts'

type Path = (string | number)[]
export type Diagnostic = { code: string, path: Path, detail: string }
type Report = (code: string, path: Path, detail: string) => void
export type Validation =
  | { ok: false, issues: Diagnostic[] }
  | { ok: true, scene: Scene & { instanceId: string }, context: Context }

function unique(values: string[], path: Path, report: Report) {
  const seen = new Set<string>()
  values.forEach((value, i) => {
    if (seen.has(value)) report('duplicate-id', [...path, i], value)
    seen.add(value)
  })
  return seen
}

function definitions(context: Context, report: Report) {
  const rows = context.definitions.definitions
  const root = ['context', 'definitions', 'definitions']
  const keys = unique(rows.map(d => d.key), root, report)
  rows.forEach((definition, index) => {
    const parent = definition.nativeParentKey
    if (parent !== null && !keys.has(parent)) report('missing-parent', [...root, index], parent)
    const path = [...root, index, 'signatures']
    unique(definition.signatures.map(s => s.id), path, report)
    definition.signatures.forEach((signature, i) => {
      const slots = [...path, i, 'slots']
      const roles = unique(signature.slots.map(s => s.id), slots, report)
      signature.slots.forEach((slot, j) => {
        unique(slot.allowedTypes, [...slots, j, 'allowedTypes'], report)
        if (slot.max !== null && slot.max < slot.min) {
          report('invalid-bounds', [...slots, j], slot.id)
        }
      })
      if(signature.descriptionTemplate && !validDescription(signature.descriptionTemplate,roles,false)) report('invalid-template',[...path,i,'descriptionTemplate'],signature.descriptionTemplate)
      for(const [role,template] of Object.entries(signature.roleDescriptions??{})) {
        if(!roles.has(role)||!validDescription(template,roles,true)) report('invalid-template',[...path,i,'roleDescriptions',role],template)
      }
      for (const [role, template] of Object.entries(signature.perspectiveTemplates)) {
        if (!roles.has(role) || !validTemplate(template, roles)) {
          report('invalid-template', [...path, i, 'perspectiveTemplates', role], template)
        }
      }
    })
  })
  return new Map(rows.map(d => [d.key, d]))
}

function checkTiming(
  item: Scene['appearances'][number] | Scene['songUsages'][number] | Assignment,
  duration: number | undefined, path: Path, report: Report
) {
  if ((timingOf(item) === 'ranges') !== (item.intervals.length > 0)) {
    report('timing-mismatch', path, item.id)
  }
  item.intervals.forEach((range, i) => {
    if (duration !== undefined && range.end > duration) {
      report('outside-file', [...path, 'intervals', i], item.id)
    }
  })
}

function entities(scene: Scene, context: Context, duration: number | undefined, report: Report) {
  const { songs, recordings } = context.registry
  const known: Record<EntityType, Set<string>> = {
    scene: new Set([scene.sceneId]),
    character: unique(scene.characters.map(c => c.id), ['scene','characters'], report),
    appearance: unique(scene.appearances.map(a => a.id), ['scene','appearances'], report),
    song_usage: unique(scene.songUsages.map(u => u.id), ['scene','songUsages'], report),
    performer: unique(context.performerIds, ['context','performerIds'], report),
    song: unique(songs.map(s => s.id), ['context','registry','songs'], report),
    recording: unique(recordings.map(r => r.id), ['context','registry','recordings'], report)
  }
  function checkRef(ref: EntityRef, path: Path) {
    if (!known[ref.type].has(ref.id)) report('dangling-reference', path, refKey(ref))
  }
  recordings.forEach((recording, i) => checkRef({ type:'song', id:recording.songId },
    ['context','registry','recordings',i,'songId']))
  const owners = new Map(scene.appearances.map(a => [a.id, a.characterId]))
  const represented = new Set(owners.values())
  for(const {performerId,characters} of duplicatePerformers(scene.characters)) {
    report('duplicate-performer',['scene','characters'],`Performer #${performerId}: ${characters.map(c=>c.id).join(', ')}`)
  }
  scene.characters.forEach((character, i) => {
    const path = ['scene','characters',i]
    if (!represented.has(character.id)) report('missing-appearance', path, character.id)
    if (character.performerId !== null) {
      checkRef({type:'performer', id:character.performerId}, [...path,'performerId'])
    }
  })
  for (const key of ['characters','appearances'] as const) {
    scene[key].forEach((item, i) => item.references?.forEach((image, j) => {
      if (duration !== undefined && image.timestamp !== undefined && image.timestamp >= duration) {
        report('outside-file', ['scene',key,i,'references',j], item.id)
      }
    }))
  }
  scene.appearances.forEach((appearance, i) => {
    const path = ['scene','appearances',i]
    checkRef({ type:'character', id:appearance.characterId }, [...path,'characterId'])
    checkTiming(appearance, duration, path, report)
  })
  scene.songUsages.forEach((usage, i) => {
    const path = ['scene','songUsages',i]
    if (usage.recordingId !== null) {
      checkRef({ type:'recording', id:usage.recordingId }, [...path,'recordingId'])
    }
    checkTiming(usage, duration, path, report)
  })
  return { checkRef, characterIdentity:participantIdentity(scene) }
}

function checkSlots(
  fact: Assignment, signature: Signature, path: Path,
  index: ReturnType<typeof entities>, exclusive: Map<string,string>, report: Report
) {
  const roles = new Set(signature.slots.map(slot => slot.id))
  for (const role of Object.keys(fact.slots)) {
    if (!roles.has(role)) report('unknown-slot', [...path, role], role)
  }
  const participants = new Map<string,string>()
  for (const slot of signature.slots) {
    const refs = fact.slots[slot.id] ?? []
    const location = [...path,slot.id]
    if (refs.length < slot.min || (slot.max !== null && refs.length > slot.max)) {
      report('cardinality', location, String(refs.length))
    }
    const seen = new Set<string>()
    refs.forEach((ref, i) => {
      const at = [...location, i]
      index.checkRef(ref, at)
      if (!slot.allowedTypes.includes(ref.type)) report('wrong-type', at, ref.type)
      const identity = signature.distinctBy === 'character' ? index.characterIdentity(ref) : refKey(ref)
      if (!slot.allowDuplicates && seen.has(identity)) report('duplicate-in-slot', at, identity)
      seen.add(identity)
      const previous = participants.get(identity)
      if (!signature.allowSameEntityAcrossSlots && previous && previous !== slot.id) {
        report('opposite-roles', at, previous)
      }
      participants.set(identity, slot.id)
      if (slot.exclusiveGroup && fact.status === 'confirmed') {
        const key = JSON.stringify([slot.exclusiveGroup,identity])
        const assigned = exclusive.get(key)
        if (assigned && assigned !== fact.id) report('exclusive', at, assigned)
        exclusive.set(key, fact.id)
      }
    })
  }
}

const input = z.strictObject({ scene:sceneSchema, context:contextSchema })

export function validateDomain(rawScene: unknown, rawContext: unknown): Validation {
  const parsed = input.safeParse({ scene: rawScene, context: rawContext })
  if (!parsed.success) {
    return { ok:false, issues:parsed.error.issues.map(issue => ({
      code:'invalid-shape', path:issue.path as Path, detail:issue.message
    })) }
  }
  // Zod returns a separate copy. Normalization never edits the caller's draft.
  const { scene, context } = parsed.data
  const issues: Diagnostic[] = []
  const report: Report = (code,path,detail) => { issues.push({code,path,detail}) }
  for (const key of ['instanceId','sceneId','fileId','durationSeconds'] as const) {
    if (scene[key] !== undefined && context[key] !== undefined && scene[key] !== context[key]) {
      report('scope-mismatch', ['scene',key], key)
    }
  }
  const duration = context.durationSeconds ?? scene.durationSeconds
  const index = entities(scene, context, duration, report)
  const tags = definitions(context, report)
  const checkTag = (key: string, path: Path) => {
    if (!tags.has(key)) report('unknown-tag', path, key)
  }
  scene.externalNativeTagKeys.forEach((key,i) => checkTag(key,['scene','externalNativeTagKeys',i]))
  const reviewed = new Set<string>()
  scene.reviewStates.forEach((review,i) => {
    const path = ['scene','reviewStates',i]
    index.checkRef(review.entity, [...path,'entity'])
    const key = JSON.stringify([review.questionId,refKey(review.entity)])
    if (reviewed.has(key)) report('duplicate-review', path, key)
    reviewed.add(key)
    if (review.status === 'answered') {
      if(review.questionId==='soundtrack'&&review.entity.type==='scene'&&review.explicitNone&&scene.songUsages.length) report('conflicting-review',path,'Soundtrack usages exist')
      unique(review.excludedTagKeys, [...path,'excludedTagKeys'], report)
      review.excludedTagKeys.forEach((tag,j) => checkTag(tag,[...path,'excludedTagKeys',j]))
    }
  })
  const facts = new Map<string,string>()
  const exclusive = new Map<string,string>()
  unique(scene.assignments.map(a => a.id), ['scene','assignments'], report)
  scene.assignments.forEach((fact,i) => {
    const path = ['scene','assignments',i]
    checkTiming(fact, duration, path, report)
    const definition = tags.get(fact.tagKey)
    if (!definition) return report('unknown-tag', path, fact.tagKey)
    if (fact.definitionRevision !== definition.revision) {
      report('definition-revision', path, fact.tagKey)
    }
    const signature = definition.signatures.find(s => s.id === fact.signatureId)
    if (!signature) return report('unknown-signature', path, fact.signatureId)
    const timing = timingOf(fact)
    if ((signature.intervalPolicy === 'required' && timing !== 'ranges') ||
        (signature.intervalPolicy === 'forbidden' && timing !== 'unknown')) {
      report('interval-policy', path, signature.intervalPolicy)
    }
    checkSlots(fact, signature, [...path,'slots'], index, exclusive, report)
    if (!signature.repeatable) {
      const key = factKey(fact, signature)
      const previous = facts.get(key)
      if (previous) report('duplicate-fact', path, previous)
      facts.set(key, fact.id)
    }
    fact.slots = canonicalSlots(fact, signature)
  })
  if (issues.length) return { ok:false, issues }
  return { ok:true, scene:{ ...scene, instanceId:context.instanceId }, context }
}

// M1's single string field boundary. Unknown versions never become empty scenes.
export function readSceneField(value: unknown, context: unknown): Validation {
  if (typeof value === 'string') {
    try { return validateDomain(JSON.parse(value), context) }
    catch (error) { if (!(error instanceof SyntaxError)) throw error }
  }
  return { ok:false, issues:[{code:'invalid-json',path:['scene'],detail:'Expected a JSON string'}] }
}
