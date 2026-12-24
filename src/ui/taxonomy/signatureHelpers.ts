import type {EntityType, Signature} from '../../core/model'

export type EntityTypeChoice = {
  value: string
  label: string
  types: readonly EntityType[]
}

export const entityTypeChoices: readonly EntityTypeChoice[] = [
  {value: 'character-performer', label: 'Character / Performer', types: ['character', 'performer']},
  {value: 'appearance', label: 'Appearance', types: ['appearance']},
  {value: 'scene', label: 'Scene', types: ['scene']},
  {value: 'song', label: 'Song', types: ['song']},
  {value: 'recording', label: 'Recording', types: ['recording']},
  {value: 'song_usage', label: 'Song usage', types: ['song_usage']}
]

function group(type: EntityType): string {
  return type === 'character' || type === 'performer' ? 'character-performer' : type
}

export function entityTypeChoice(types: readonly EntityType[]): string {
  const groups = [...new Set(types.map(group))]
  if (!groups.length) return ''
  if (groups.length === 1) return groups[0]
  return 'custom:' + [...groups].sort().join('+')
}

export function entityTypeChoicesFor(types: readonly EntityType[]): EntityTypeChoice[] {
  const value = entityTypeChoice(types)
  if (!value.startsWith('custom:')) return [...entityTypeChoices]
  return [{value, label: entityTypeLabel(types), types}, ...entityTypeChoices]
}

export function entityTypeLabel(types: readonly EntityType[]): string {
  const labels = [...new Set(types.map(group))].map(id =>
    entityTypeChoices.find(choice => choice.value === id)?.label ?? id.replaceAll('_', ' '))
  return labels.join(' · ') || 'No eligible type'
}

export function signatureLabel(signature: Pick<Signature, 'slots'>, index = 0): string {
  const labels = signature.slots.map(slot => slot.label.trim()).filter(Boolean)
  return labels.length ? labels.join(' → ') : `Signature ${index + 1}`
}
