import type { Entry as IdentityEntry } from '../src/core/characters'
import {
  signature,
  type Appearance,
  type Character,
  type Context,
  type Definition,
  type EntityRef,
  type Registry as SoundtrackRegistry,
  type Scene,
} from '../src/core/model'
import { blank, type Expression } from '../src/core/search'
import type { Category, Snapshot, Tag } from '../src/core/taxonomy'
import { builtInConfig } from '../src/core/questionnaire'
import type { RuleConfig } from '../src/core/rules/config'
import type { ruleLibrary } from '../src/adapters/stash/rules'
import type { PerformerProfile, SceneDetail } from '../src/adapters/stash/probe'
import { sorts, type Filters } from '../src/adapters/stash/scenes'
import type { Query } from '../src/adapters/stash/search'
import { cover } from '../src/ui/shared/covers'

export const noop = () => {}
export const asyncNoop = async () => {}

export const appearanceSignature = signature.parse({
  id: 'appearance',
  slots: [{ id: 'subject', label: 'Subject', allowedTypes: ['appearance'], min: 1, max: 1 }],
})

export const sceneSignature = signature.parse({
  id: 'scene',
  slots: [{ id: 'target', label: 'Target', allowedTypes: ['scene'], min: 1, max: 1 }],
})

export const sampleCategories: Category[] = [
  {
    id: 'clothing',
    label: 'Clothing',
    description: 'Outfits and wearable accessories.',
    artwork: null,
    kind: 'branch',
    order: 0,
    primary: null,
    secondary: [],
  },
  {
    id: 'outfits',
    label: 'Outfits',
    description: 'Complete outfit tags.',
    artwork: null,
    kind: 'leaf',
    order: 1,
    primary: 'clothing',
    secondary: [],
  },
  {
    id: 'accessories',
    label: 'Accessories',
    description: 'Wearable accessory tags.',
    artwork: null,
    kind: 'leaf',
    order: 2,
    primary: 'clothing',
    secondary: [],
  },
]

export const sampleDefinitions: Definition[] = [
  {
    key: 'native:1',
    displayName: 'Glasses',
    revision: 1,
    primaryCategoryId: 'accessories',
    secondaryCategoryIds: [],
    nativeParentKey: null,
    signatures: [appearanceSignature, sceneSignature],
  },
  {
    key: 'native:2',
    displayName: 'Hat',
    revision: 1,
    primaryCategoryId: 'accessories',
    secondaryCategoryIds: [],
    nativeParentKey: null,
    signatures: [appearanceSignature, sceneSignature],
  },
  {
    key: 'native:3',
    displayName: 'School Uniform',
    revision: 1,
    primaryCategoryId: 'outfits',
    secondaryCategoryIds: [],
    nativeParentKey: null,
    signatures: [appearanceSignature, sceneSignature],
  },
]

export const sampleArtwork = [
  { key: 'native:1', native: cover('tag', 'tag/glasses'), artwork: null },
  { key: 'native:2', native: cover('tag', 'tag/hat'), artwork: null },
  { key: 'native:3', native: cover('tag', 'tag/uniform'), artwork: null },
]

export const sampleRuleLibrary = (): Awaited<ReturnType<typeof ruleLibrary>> => ({
  definitions: sampleDefinitions.map(definition => ({
    ...definition,
    revision: definition.revision ?? 1,
    nativeParentKey: null,
  })),
  categories: sampleCategories,
  artwork: sampleArtwork,
})

export const sampleRuleConfig = (): RuleConfig => structuredClone(builtInConfig)

export const sampleCatalog = (): SoundtrackRegistry => ({
  schema_version: 1,
  songs: [
    {
      id: 'work-a',
      title: 'Night Signal',
      artists: ['Metadata Band'],
      description: 'First work description',
    },
    {
      id: 'work-b',
      title: 'Second Work',
      artists: ['Metadata Band'],
    },
    {
      id: 'work-c',
      title: 'Archived Work',
      artists: ['Archive Artist'],
      archived: true,
    },
  ],
  recordings: [
    { id: 'rec-a1', songId: 'work-a', version: 'Radio Edit', bpm: 120, key: 'C minor' },
    { id: 'rec-a2', songId: 'work-a', version: 'Slowed', bpm: 90, key: 'D minor' },
    { id: 'rec-b1', songId: 'work-b', version: 'Original' },
    { id: 'rec-c1', songId: 'work-c', version: 'Old Version', archived: true },
  ],
})

export const sampleUnknownCharacter: Character = {
  id: 'char-a',
  label: 'Unknown 1',
  identityStatus: 'unknown',
  performerId: null,
}

export const sampleUnknownLook: Appearance = {
  id: 'look-a',
  characterId: 'char-a',
  label: 'Default',
  intervals: [],
  timing: 'unknown',
}

export const sampleIdentifiedCharacter: Character = {
  id: 'char-b',
  label: 'Ada lead',
  identityStatus: 'identified',
  performerId: '1',
}

export const sampleIdentifiedLook: Appearance = {
  id: 'look-b',
  characterId: 'char-b',
  label: 'Uniform',
  intervals: [{ start: 0.5, end: 1.5 }],
  timing: 'ranges',
}

export const sampleSceneDoc = (): Scene => ({
  schema_version: 1,
  revision: 1,
  sceneId: '1',
  fileId: '1',
  instanceId: '00000000-0000-4000-8000-000000000001',
  characters: [sampleUnknownCharacter],
  appearances: [sampleUnknownLook],
  songUsages: [
    {
      id: 'usage-a',
      identityStatus: 'unknown',
      recordingId: null,
      label: 'Mystery cue',
      intervals: [],
      timing: 'unknown',
    },
  ],
  assignments: [],
  externalNativeTagKeys: [],
  reviewStates: [],
})

export const sampleContext = (): Context => ({
  instanceId: '00000000-0000-4000-8000-000000000001',
  sceneId: '1',
  fileId: '1',
  durationSeconds: 3,
  performerIds: ['1'],
  performerGenders: { '1': 'FEMALE' },
  nativePerformerIds: ['1'],
  registry: sampleCatalog(),
  definitions: { schema_version: 1, definitions: sampleDefinitions },
})

export const sampleSceneDetail = (overrides: Partial<SceneDetail> = {}): SceneDetail => ({
  id: '1',
  title: 'Night Signal',
  date: '2026-12-27',
  details: 'A sample scene for Storybook.',
  director: 'Sample Director',
  code: 'STORY-1',
  rating100: 85,
  organized: false,
  urls: ['https://example.invalid/scene'],
  tags: [{ id: '1', name: 'SMX Action' }],
  performers: [{ id: '1', name: 'SMX Ada', image_path: null, gender: 'FEMALE' }],
  paths: { screenshot: null, stream: null },
  updated_at: '2026-12-27T00:00:00Z',
  custom_fields: { 'smx.scene.v1': JSON.stringify(sampleSceneDoc()) },
  files: [{ id: '1', basename: 'night-signal.mp4', duration: 3, width: 320, height: 180 }],
  ...overrides,
})

export const samplePerformer = (overrides: Partial<PerformerProfile> = {}): PerformerProfile => ({
  id: '1',
  name: 'SMX Ada',
  image_path: null,
  gender: 'FEMALE',
  alias_list: ['Leader alias'],
  details: 'Lead performer for synthetic scenes.',
  tags: [{ id: '1', name: 'SMX Legacy' }],
  scene_count: 2,
  updated_at: '2026-12-27T00:00:00Z',
  custom_fields: {},
  ...overrides,
})

export const sampleUnknownEntry = (): IdentityEntry => ({
  scene: '1',
  title: 'Night Signal',
  character: sampleUnknownCharacter,
  variants: [sampleUnknownLook],
  look: sampleUnknownLook,
  facts: 0,
})

export const sampleIdentifiedEntry = (): IdentityEntry => ({
  scene: '1',
  title: 'Night Signal',
  character: sampleIdentifiedCharacter,
  person: samplePerformer(),
  variants: [sampleIdentifiedLook],
  look: sampleIdentifiedLook,
  facts: 1,
})

export const sampleFilters = (): Filters => ({ tags: [], performers: [] })

export const sampleQuery = (): Query => ({
  version: 1,
  search: '',
  sort: sorts[0],
  tags: [],
  performers: [],
  advanced: blank(),
})

export const sampleExpression = (): Expression => ({
  scope: 'scene',
  quantifier: 'some',
  op: 'and',
  terms: [{ kind: 'unknown' }],
})

export const sampleTag = (): Tag => ({
  id: '1',
  nativeImage: false,
  name: 'Glasses',
  description: 'Wearable accessory tag.',
  parents: [],
  stamp: '2026-12-27T00:00:00Z',
  extension: {
    version: 1,
    instanceId: '00000000-0000-4000-8000-000000000001',
    tagId: '1',
    revision: 1,
    definitionRevision: 1,
    catalogKey: null,
    artwork: null,
    primary: 'accessories',
    secondary: [],
    signatures: [appearanceSignature, sceneSignature],
  },
})

export const sampleSnapshot = (): Snapshot => ({
  categories: sampleCategories,
  tags: [sampleTag()],
  registry: {
    version: 1,
    revision: 1,
    instanceId: '00000000-0000-4000-8000-000000000001',
    categories: sampleCategories,
    pending: null,
  },
})

export const asRef = (type: EntityRef['type'], id: string): EntityRef => ({ type, id })
