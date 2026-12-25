import { z } from 'zod'
import { timingFields } from './time.ts'
import { normalizeGender } from './gender.ts'

const id = z.string().regex(/\S/)
const revision = z.int().nonnegative()
const version = z.literal(1)
const entityType = z.enum(['scene', 'performer', 'character', 'appearance', 'song', 'recording', 'song_usage'])
const ref = z.strictObject({ type: entityType, id })
const role = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]*$/)
  .refine(key => !Object.hasOwn(Object.prototype, key), 'Reserved role name')

export type EntityRef = z.infer<typeof ref>
export type EntityType = EntityRef['type']

// Zod skips an own __proto__ key when reading a record. Reject it before
// parsing so an unrecognized slot or template can never disappear on save.
function roleMap<T extends z.ZodType>(value: T) {
  return z.unknown().refine(input =>
    !input || typeof input !== 'object' || !Object.hasOwn(input, '__proto__'),
    'Reserved role name'
  ).pipe(z.record(role, value))
}

const slot = z.strictObject({
  id: role, label: id, allowedTypes: z.array(entityType).min(1),
  min: z.int().nonnegative(), max: z.int().positive().nullable(),
  ordered: z.boolean().default(false),
  allowDuplicates: z.boolean().default(false),
  exclusiveGroup: id.optional()
})

export const signature = z.strictObject({
  id, slots: z.array(slot).min(1),
  allowSameEntityAcrossSlots: z.boolean().default(false),
  distinctBy: z.enum(['entity', 'character']).default('entity'),
  repeatable: z.boolean().default(false),
  intervalPolicy: z.enum(['optional', 'required', 'forbidden']).default('optional'),
  perspectiveTemplates: roleMap(id).default({}),
  descriptionTemplate: id.optional(),
  roleDescriptions: roleMap(id).optional()
})

export type Slot = z.infer<typeof slot>
export type Signature = z.infer<typeof signature>

export const definitionsSchema = z.strictObject({
  schema_version: version,
  definitions: z.array(z.strictObject({
    key: id, displayName: id, revision: revision.optional(),
    primaryCategoryId: id, secondaryCategoryIds: z.array(id),
    nativeParentKey: id.nullable(), fixtureOnly: z.boolean().optional(),
    signatures: z.array(signature).min(1)
  }))
})

export type Definition = z.infer<typeof definitionsSchema>['definitions'][number]

const assignment = z.strictObject({
  id, tagKey: id, signatureId: id, definitionRevision: revision.optional(),
  slots: roleMap(z.array(ref)),
  ...timingFields,
  origin: z.enum(['manual', 'derived', 'import', 'external']),
  status: z.enum(['draft', 'confirmed'])
})
export type Assignment = z.infer<typeof assignment>

const referenceImage = z.strictObject({
  assetId: id.optional(), timestamp: z.number().nonnegative().optional()
}).refine(x => x.assetId !== undefined || x.timestamp !== undefined, 'Empty image reference')

const characterFields = {
  id, label: id, gender: id.optional(), notes: z.string().optional(),
  references: z.array(referenceImage).optional()
}
const character = z.discriminatedUnion('identityStatus', [
  z.strictObject({ ...characterFields, identityStatus: z.literal('unknown'), performerId: z.null().default(null) }),
  z.strictObject({ ...characterFields, identityStatus: z.literal('identified'), performerId: id })
])
const appearance = z.strictObject({
  id, characterId: id, label: id, references: z.array(referenceImage).optional(), ...timingFields
})
const usageFields = {
  id, label: id.optional(), notes: z.string().optional(), ...timingFields,
  sourceOffset: z.number().nonnegative().optional(),
  speed: z.number().positive().optional(), pitch: z.number().optional()
}
const usage = z.discriminatedUnion('identityStatus', [
  z.strictObject({ ...usageFields, identityStatus: z.literal('unknown'), recordingId: z.null().default(null) }),
  z.strictObject({ ...usageFields, identityStatus: z.literal('identified'), recordingId: id })
])

const reviewContext = { questionId: id, entity: ref }
const review = z.discriminatedUnion('status', [
  z.strictObject({ ...reviewContext, status: z.enum(['unreviewed', 'reviewed-unknown', 'not-applicable']) }),
  z.strictObject({
    ...reviewContext, status: z.literal('answered'),
    excludedTagKeys: z.array(id).default([]), explicitNone: z.boolean().default(false)
  })
])
export type ReviewState = z.infer<typeof review>

export const sceneSchema = z.strictObject({
  schema_version: version, revision, sceneId: id, fileId: id,
  instanceId: id.optional(), durationSeconds: z.number().positive().optional(),
  characters: z.array(character), appearances: z.array(appearance),
  songUsages: z.array(usage), assignments: z.array(assignment),
  externalNativeTagKeys: z.array(id), reviewStates: z.array(review),
  lastProjection: z.strictObject({
    tagIds: z.array(id), performerIds: z.array(id),
    owners: z.array(z.strictObject({
      kind: z.enum(['tag','performer']), nativeId: id,
      source: z.enum(['direct','context','rule','external','character']),
      localId: id.optional()
    })).optional()
  }).optional()
})

export const registrySchema = z.strictObject({
  schema_version: version, revision: revision.optional(),
  songs: z.array(z.strictObject({ id, archived:z.boolean().optional(), title: id, artists: z.array(id), aliases: z.array(id).optional(),
    description:z.string().optional(), links:z.array(z.url({protocol:/^https?$/})).optional(),
    artwork:z.string().regex(/^png:[a-f0-9]{64}$/).nullable().optional(), release:z.string().optional(),
    rating:z.int().min(1).max(100).optional(), tags:z.array(id).optional() })),
  recordings: z.array(z.strictObject({ id, archived:z.boolean().optional(), songId: id, version: id, artists:z.array(id).optional(),
    musicBrainzId:z.uuid().optional(), isrc:z.string().optional(), bpm:z.number().positive().optional(),
    key:z.string().optional(), release:z.string().optional(),
    artwork:z.string().regex(/^png:[a-f0-9]{64}$/).nullable().optional(), tags:z.array(id).optional() }))
})

export const contextSchema = z.strictObject({
  instanceId: id, sceneId: id, fileId: id, durationSeconds: z.number().positive().optional(),
  performerIds: z.array(id), registry: registrySchema, definitions: definitionsSchema
})

export type Scene = z.infer<typeof sceneSchema>
export type Character = Scene['characters'][number]
export type Appearance = Scene['appearances'][number]
export type SongUsage = Scene['songUsages'][number]
export type Registry = z.infer<typeof registrySchema>
export type Song = Registry['songs'][number]
export type Recording = Registry['recordings'][number]
export type Context = z.infer<typeof contextSchema>

// The caller supplies stable IDs. No global entity is created or guessed.
export function newCharacter(characterId: string, appearanceId: string, label: string) {
  return {
    character: character.parse({ id: characterId, label, identityStatus: 'unknown' }),
    appearance: appearance.parse({ id: appearanceId, characterId, label: 'Default' })
  }
}

export function linkPerformer(local: Character, performerId: string,
  profile?: {name: string, gender?: string | null}): Character {
  if (!profile) return character.parse({ ...local, identityStatus: 'identified', performerId })
  const { gender: _gender, ...fields } = local
  const gender = normalizeGender(profile.gender)
  return character.parse({
    ...fields, label: profile.name, identityStatus: 'identified', performerId,
    ...(gender ? { gender } : {})
  })
}

export function linkRecording(local: SongUsage, recordingId: string): SongUsage {
  return usage.parse({ ...local, identityStatus: 'identified', recordingId })
}
