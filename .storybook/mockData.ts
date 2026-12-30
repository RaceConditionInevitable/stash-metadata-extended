import type { Scene, Registry } from '../src/core/model'
import { signature } from '../src/core/model'
import { categorySchema, extensionSchema, registrySchema, type Category, type Snapshot } from '../src/core/taxonomy'
import { ruleSchema, type RuleConfig } from '../src/core/rules/config'
import { preferencesSchema, type Preferences, defaultPreferences, clonePreferenceValues } from '../src/core/preferences'
import { blank } from '../src/core/search'
import { builtInConfig } from '../src/core/questionnaire'
import { sorts } from '../src/adapters/stash/scenes'
import { collections as devCollections } from '../src/ui/dev/fixtures'
import categorySeed from '../catalog/categories.seed.json'
import catalogSeed from '../catalog/tag-definitions.seed.json'
import fixtureScene from '../fixtures/scene-example.json'
import fixtureDefinitions from '../fixtures/tag-definitions.json'
import fixtureRegistry from '../fixtures/registry-example.json'
import fixtureRules from '../fixtures/rules-and-profiles.json'
import { sampleCatalog } from './storyFixtures'

export const STORY_INSTANCE = '00000000-0000-4000-8000-000000000001'

// A tiny deterministic PNG used for artwork retrieval and upload verification.
export const STORY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8Dwn4GBgeE/iPGfAQAs4wX7WKl8oQAAAABJRU5ErkJggg=='
export const STORY_PNG_KEY = 'png:7139b4f4f983246c7a8fb0bef7969333f2c181cf1998843e9ec2e50d7d8aa15d'

export type MockScenario = 'default' | 'large' | 'empty' | 'missing' | 'loading' | 'error' | 'permission'

export type MockTag = {
  id: string
  name: string
  description: string | null
  custom_fields: Record<string, unknown>
  updated_at: string
  parents: string[]
  image_path: string | null
  aliases: string[]
  image?: { base64: string; contentType: string }
}

export type MockPerformer = {
  id: string
  name: string
  image_path: string | null
  gender: string | null
  alias_list: string[]
  details: string
  tag_ids: string[]
  updated_at: string
  custom_fields: Record<string, unknown>
  image?: { base64: string; contentType: string }
}

export type MockScene = {
  id: string
  title: string
  date: string | null
  details: string | null
  director: string | null
  code: string | null
  rating100: number | null
  organized: boolean
  urls: string[]
  custom_fields: Record<string, unknown>
  updated_at: string
  tag_ids: string[]
  performer_ids: string[]
  file: { id: string; basename: string; duration: number; width: number; height: number }
  paths: { screenshot: string | null; stream: string | null }
}

export type MockDataset = {
  scenario: MockScenario
  scenes: MockScene[]
  tags: MockTag[]
  performers: MockPerformer[]
  taxonomy: Snapshot['registry']
  rules: RuleConfig
  songs: Registry
  queue: { version: 1; revision: number; profile: string; ids: string[]; cursor: number }
  preferences: Preferences
  searches: { version: 1; revision: number; items: { id: string; name: string; query: Record<string, unknown> }[] }
  artwork: Map<string, string>
}

type RawDefinition = {
  key: string
  displayName: string
  primaryCategoryId: string
  secondaryCategoryIds: string[]
  nativeParentKey: string | null
  signatures: unknown[]
  revision?: number
}

const asDate = (offset = 0) => new Date(Date.UTC(2026, 11, 27, 0, 0, offset)).toISOString()
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scene'
const numeric = (id: string) => BigInt(id)

function definitionsFor(scenario: MockScenario): { tags: MockTag[]; ruleMap: Map<string, string> } {
  if (scenario === 'empty') return { tags: [], ruleMap: new Map() }
  const extra = (fixtureDefinitions.definitions as RawDefinition[]).map(raw => ({ raw, extra: true }))
  const catalog = (catalogSeed.definitions as RawDefinition[]).map(raw => ({ raw, extra: false }))
  const staticSceneTagKeys = new Set<string>()
  const rawScene = fixtureScene as unknown as { assignments: { tagKey: string }[]; externalNativeTagKeys: string[] }
  for (const fact of rawScene.assignments) staticSceneTagKeys.add(fact.tagKey)
  for (const key of rawScene.externalNativeTagKeys) staticSceneTagKeys.add(key)
  let chosenCatalog: typeof catalog
  if (scenario === 'large') chosenCatalog = catalog
  else {
    const seen = new Set<string>()
    const picks = []
    for (const entry of catalog) {
      if (!seen.has(entry.raw.primaryCategoryId)) {
        seen.add(entry.raw.primaryCategoryId)
        picks.push(entry)
      }
    }
    for (const key of staticSceneTagKeys) {
      if (!picks.some(entry => entry.raw.key === key)) {
        const found = catalog.find(entry => entry.raw.key === key)
        if (found) picks.push(found)
      }
    }
    chosenCatalog = picks
  }
  const merged = [...extra, ...chosenCatalog]
  const tags: MockTag[] = []
  const ruleMap = new Map<string, string>()
  merged.forEach(({ raw, extra }, index) => {
    const id = String(index + 1)
    const signatures = raw.signatures.map(item => signature.parse(item))
    const extension = extensionSchema.parse({
      version: 1,
      instanceId: STORY_INSTANCE,
      tagId: id,
      revision: 1,
      definitionRevision: raw.revision ?? 1,
      catalogKey: extra ? null : raw.key,
      artwork: extra ? null : raw.key,
      primary: raw.primaryCategoryId,
      secondary: raw.secondaryCategoryIds,
      signatures,
    })
    const updateTime = asDate(index)
    tags.push({
      id,
      name: raw.displayName,
      description: `${raw.displayName} fixture tag${extra ? ' (story extension)' : ''}.`,
      custom_fields: { 'smx.tag.v1': JSON.stringify(extension) },
      updated_at: updateTime,
      parents: [],
      image_path: null,
      aliases: raw.displayName === 'Glasses' ? ['Spectacles'] : [],
    })
    ruleMap.set(raw.key, `native:${id}`)
  })
  return { tags, ruleMap }
}

function categoriesFor(scenario: MockScenario): Category[] {
  if (scenario === 'empty') return []
  return (categorySeed.categories as {
    id: string; name: string; kind: 'branch' | 'leaf'; primaryParentId: string | null;
    secondaryParentIds: string[]; description: string
  }[]).map((row, index) => categorySchema.parse({
    id: row.id,
    label: row.name,
    description: row.description,
    artwork: null,
    kind: row.kind,
    order: index,
    primary: row.primaryParentId,
    secondary: row.secondaryParentIds,
  }))
}

function adaptFixtureScene(tagIds: Map<string, string>): Scene {
  const raw = structuredClone(fixtureScene) as unknown as {
    schema_version: 1; revision: number; sceneId: string; fileId: string; durationSeconds: number;
    characters: Scene['characters']; appearances: Scene['appearances']; songUsages: Scene['songUsages'];
    assignments: (Scene['assignments'][number] & { tagKey: string })[]; externalNativeTagKeys: string[];
    reviewStates: Scene['reviewStates']
  }
  const key = (value: string) => {
    const id = tagIds.get(value)
    return id ? `native:${id}` : value
  }
  const performer = (id: string | null) => {
    if (id === 'performer-a') return '1'
    if (id === 'performer-b') return '2'
    if (id === 'performer-c') return '3'
    return id
  }
  const doc = {
    ...raw,
    schema_version: 1 as const,
    revision: 1,
    sceneId: '1',
    fileId: '1',
    durationSeconds: 120,
    instanceId: STORY_INSTANCE,
    characters: raw.characters.map(character => ({
      ...character,
      ...(character.performerId === null || character.performerId === undefined ? {} : { performerId: performer(character.performerId)! }),
    })),
    appearances: raw.appearances,
    songUsages: raw.songUsages,
    assignments: raw.assignments.map(fact => ({
      ...fact,
      tagKey: key(fact.tagKey),
      definitionRevision: 1,
    })),
    externalNativeTagKeys: raw.externalNativeTagKeys.map(key),
    reviewStates: raw.reviewStates.map(review => review.status === 'answered'
      ? { ...review, excludedTagKeys: review.excludedTagKeys.map(key) }
      : review),
  }
  return doc as Scene
}

function minimalDocument(id: string, duration: number, mode: number, performerId?: string): Scene {
  const characterId = `char-${id}`
  const appearanceId = `look-${id}`
  const characters: Scene['characters'] = []
  const appearances: Scene['appearances'] = []
  if (mode === 1) {
    characters.push({ id: characterId, label: `Unknown ${id}`, identityStatus: 'unknown', performerId: null })
    appearances.push({ id: appearanceId, characterId, label: 'Default', timing: 'unknown', intervals: [] })
  } else if (mode === 2 && performerId) {
    characters.push({ id: characterId, label: 'Recognized character', identityStatus: 'identified', performerId })
    appearances.push({
      id: appearanceId, characterId, label: mode % 2 ? 'Default' : 'Alternate',
      timing: 'ranges', intervals: [{ start: 0, end: Math.min(duration, 45) }],
    })
  }
  const reviewStates: Scene['reviewStates'] = []
  if (mode % 4 === 0 || mode === 1) {
    reviewStates.push(
      { questionId: 'roster', entity: { type: 'scene', id }, status: 'answered', excludedTagKeys: [], explicitNone: false },
      { questionId: 'scene-music', entity: { type: 'scene', id }, status: 'answered', excludedTagKeys: [], explicitNone: false },
    )
    if (mode === 1) reviewStates.push({ questionId: 'scene-review', entity: { type: 'scene', id }, status: 'reviewed-unknown' })
    else reviewStates.push({ questionId: 'scene-review', entity: { type: 'scene', id }, status: 'answered', excludedTagKeys: [], explicitNone: false })
    if (appearanceId && characters.length) {
      reviewStates.push({ questionId: 'eyewear', entity: { type: 'appearance', id: appearanceId }, status: 'not-applicable' })
    }
  } else if (mode === 2) {
    reviewStates.push({ questionId: 'roster', entity: { type: 'scene', id }, status: 'answered', excludedTagKeys: [], explicitNone: false })
  }
  return {
    schema_version: 1,
    revision: 1,
    sceneId: id,
    fileId: id,
    instanceId: STORY_INSTANCE,
    durationSeconds: duration,
    characters,
    appearances,
    songUsages: [],
    assignments: [],
    externalNativeTagKeys: [],
    reviewStates,
  } as Scene
}


function buildSongs(scenario: MockScenario): { registry: Registry; artwork: Map<string, string> } {
  const artwork = new Map<string, string>([[STORY_PNG_KEY, STORY_PNG_BASE64]])
  if (scenario === 'empty') return { registry: { schema_version: 1, revision: 0, songs: [], recordings: [] }, artwork }
  const base = structuredClone(fixtureRegistry) as unknown as Registry
  const sample = sampleCatalog()
  const songs = [...base.songs, ...sample.songs]
  const recordings = [...base.recordings, ...sample.recordings]
  // Add an archived work from the existing Storybook sample fixture.
  for (const song of songs) {
    if (song.id === 'work-a') {
      song.artwork = STORY_PNG_KEY
      song.tags = []
      song.description = 'A reusable song with two recording versions.'
    }
  }
  const total = scenario === 'large' ? 30 : songs.length
  for (let index = songs.length; index < total; index++) {
    const id = `story-song-${index + 1}`
    const title = devCollections.song[index % devCollections.song.length]?.title || `Story Song ${index + 1}`
    const suffix = index >= devCollections.song.length ? ` ${Math.floor(index / devCollections.song.length) + 1}` : ''
    songs.push({
      id,
      title: `${title}${suffix}`,
      artists: index % 3 === 0 ? ['Fixture Ensemble'] : index % 3 === 1 ? ['Metadata Band'] : ['Synthetic Choir'],
      description: 'Generated from the shared Storybook fixture collection.',
      ...(index % 4 === 0 ? { artwork: STORY_PNG_KEY } : {}),
    })
    recordings.push(
      { id: `${id}-original`, songId: id, version: 'Original', bpm: 112 + index % 20, key: 'C minor' },
      { id: `${id}-alternate`, songId: id, version: 'Alternate mix', bpm: 104 + index % 18, key: 'D major' },
    )
  }
  // The fixture scene refers to rec-1; keep a matching active song.
  if (!songs.some(song => song.id === 'song-1')) songs.unshift(...base.songs)
  if (!recordings.some(recording => recording.id === 'rec-1')) recordings.unshift(...base.recordings)
  return { registry: { schema_version: 1, revision: 1, songs, recordings }, artwork }
}

function buildPerformers(scenario: MockScenario, count: number, tagIds: string[]) {
  if (scenario === 'empty') return []
  const names = devCollections.character.map(item => item.title)
  const output: MockPerformer[] = []
  for (let index = 0; index < count; index++) {
    const id = String(index + 1)
    const name = names[index % names.length] + (index >= names.length ? ` ${Math.floor(index / names.length) + 1}` : '')
    const gender = index % 3 === 0 ? 'FEMALE' : index % 3 === 1 ? 'MALE' : null
    output.push({
      id,
      name,
      image_path: null,
      gender,
      alias_list: index === 0 ? ['Lead alias'] : [],
      details: index === 0 ? 'Canonical global character from the story fixture collection.' : '',
      tag_ids: index === 0 && tagIds[0] ? [tagIds[0]] : [],
      updated_at: asDate(index + 10),
      custom_fields: {},
    })
  }
  return output
}

function buildScenes(scenario: MockScenario, baseDoc: Scene, tagIds: Map<string, string>, performerCount: number): MockScene[] {
  if (scenario === 'empty') return []
  const count = scenario === 'large' ? 105 : 6
  const tagIdList = [...tagIds.values()]
  const scenes: MockScene[] = []
  for (let index = 0; index < count; index++) {
    const id = String(index + 1)
    const titleBase = devCollections.scene[index % devCollections.scene.length]?.title || `Scene ${id}`
    const title = index === 0 ? 'Night Signal' : index >= devCollections.scene.length ? `${titleBase} ${Math.floor(index / devCollections.scene.length) + 1}` : titleBase
    const duration = index === 0 ? 120 : 48 + (index * 17) % 150
    const file = { id, basename: `${slug(title)}-${id}.mp4`, duration, width: 1920, height: 1080 }
    let doc: Scene
    if (index === 0) doc = structuredClone(baseDoc)
    else {
      const mode = index % 4
      const performerId = performerCount ? String((index % performerCount) + 1) : undefined
      doc = minimalDocument(id, duration, mode, performerId)
      // Give some scenes native links that are not represented in the local roster.
      if (index === 1 && performerCount) {
        doc.characters = []
        doc.reviewStates = doc.reviewStates.filter(review => !['character', 'appearance'].includes(review.entity.type))
      }
    }
    if (index === 0) {
      // Scene 0 retains the fixture's native links and the fixture's local evidence.
    }
    const nativePerformers = index === 0
      ? ['1', '2'].filter(id => Number(id) <= performerCount)
      : index % 4 === 2 && performerCount
        ? [String((index % performerCount) + 1)]
        : index === 1 && performerCount
          ? ['2'].filter(id => Number(id) <= performerCount)
          : index % 7 === 0 && performerCount
            ? [String((index % performerCount) + 1)]
            : []
    // Keep generated docs consistent with their native performer links.
    if (index > 0) {
      const linked = new Set(nativePerformers)
      doc.characters = doc.characters.filter(character => character.performerId === null || (character.performerId !== undefined && linked.has(character.performerId)))
      const remainingCharacters = new Set(doc.characters.map(character => character.id))
      doc.appearances = doc.appearances.filter(appearance => remainingCharacters.has(appearance.characterId))
    }
    const customFields: Record<string, unknown> = { 'smx.scene.v1': JSON.stringify(doc) }
    const nativeTags = index === 0
      ? [tagIds.get('fixture/glasses') ?? tagIdList[0]].filter((value): value is string => !!value)
      : tagIdList.length && index % 3 === 0 ? [tagIdList[index % tagIdList.length]] : []
    scenes.push({
      id,
      title,
      date: `2026-${String(1 + (index % 11)).padStart(2, '0')}-${String(1 + (index * 7) % 27).padStart(2, '0')}`,
      details: index === 0 ? 'A synthetic scene built from the shared fixture scene.' : null,
      director: index % 5 === 0 ? 'Sample Director' : null,
      code: index % 4 === 0 ? `STORY-${id}` : null,
      rating100: index % 6 === 0 ? 85 : null,
      organized: index % 5 === 0,
      urls: index === 0 ? ['https://example.invalid/scene/1'] : [],
      custom_fields: customFields,
      updated_at: asDate(index),
      tag_ids: nativeTags,
      performer_ids: nativePerformers,
      file,
      paths: { screenshot: null, stream: null },
    })
  }
  if (scenario === 'missing') {
    // Deliberately malformed and dangling evidence for partial/error stories.
    const broken: MockScene = {
      ...structuredClone(scenes[0]),
      id: '90', title: 'Malformed scene document', code: 'BROKEN', updated_at: asDate(90),
      custom_fields: { 'smx.scene.v1': '{broken' },
      file: { id: '90', basename: 'malformed-90.mp4', duration: 42, width: 1280, height: 720 },
      tag_ids: [], performer_ids: [],
    }
    const danglingDoc = structuredClone(baseDoc)
    danglingDoc.sceneId = '91'; danglingDoc.fileId = '91'; danglingDoc.revision = 1
    danglingDoc.characters = [{ id: 'char-91', label: 'Missing performer', identityStatus: 'identified', performerId: '999' }]
    danglingDoc.appearances = [{ id: 'look-91', characterId: 'char-91', label: 'Default', timing: 'unknown', intervals: [] }]
    danglingDoc.assignments = []
    danglingDoc.externalNativeTagKeys = []
    danglingDoc.reviewStates = []
    const dangling: MockScene = {
      ...structuredClone(scenes[0]),
      id: '91', title: 'Scene with a missing native performer', code: 'DANGLING', updated_at: asDate(91),
      custom_fields: { 'smx.scene.v1': JSON.stringify(danglingDoc) },
      file: { id: '91', basename: 'dangling-91.mp4', duration: 42, width: 1920, height: 1080 },
      tag_ids: [], performer_ids: [],
    }
    scenes.push(broken, dangling)
  }
  return scenes
}

function adaptRules(ruleMap: Map<string, string>, scenario: MockScenario): RuleConfig {
  if (scenario === 'empty') return structuredClone(builtInConfig)
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit)
    if (value && typeof value === 'object') {
      const object = value as Record<string, unknown>
      const result: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(object)) {
        if (key === 'tagKey' && typeof item === 'string') result[key] = ruleMap.get(item) ?? item
        else if (key === 'tagKeys' && Array.isArray(item)) result[key] = item.map(entry => typeof entry === 'string' ? ruleMap.get(entry) ?? entry : entry)
        else result[key] = visit(item)
      }
      return result
    }
    return value
  }
  return ruleSchema.parse(visit(fixtureRules))
}

function buildQueue(scenario: MockScenario): MockDataset['queue'] {
  if (scenario === 'empty') return { version: 1, revision: 0, profile: 'quick', ids: [], cursor: 0 }
  if (scenario === 'large') return { version: 1, revision: 4, profile: 'quick', ids: ['1', '3', '5', '7', '9', '11', '13'], cursor: 2 }
  return { version: 1, revision: 2, profile: 'quick', ids: ['1', '3', '4'], cursor: 0 }
}

function buildPreferences(scenario: MockScenario, theme: 'dark' | 'light', density: 'compact' | 'comfortable'): Preferences {
  const values = clonePreferenceValues(defaultPreferences.values)
  values.display.theme = theme
  values.display.density = density
  return preferencesSchema.parse({ version: 1, revision: 0, values })
}

function buildSearches(scenario: MockScenario, tagIds: Map<string, string>, performerCount: number): MockDataset['searches'] {
  if (scenario === 'empty') return { version: 1, revision: 0, items: [] }
  const glasses = tagIds.get('fixture/glasses')
  const items = [
    {
      id: '00000000-0000-4000-8000-000000000101',
      name: 'Recent scenes',
      query: { version: 1, search: 'Night', sort: sorts[0], tags: [], performers: [], advanced: blank() },
    },
    {
      id: '00000000-0000-4000-8000-000000000102',
      name: 'Glasses scenes',
      query: {
        version: 1, search: '', sort: sorts[2],
        tags: glasses ? [{ id: glasses, name: 'Glasses' }] : [],
        performers: performerCount ? [{ id: '1', name: 'Rin' }] : [],
        advanced: blank(),
      },
    },
  ]
  return { version: 1, revision: 2, items }
}

export function createMockDataset(scenario: MockScenario, options: { theme?: 'dark' | 'light'; density?: 'compact' | 'comfortable' } = {}): MockDataset {
  const { tags, ruleMap } = definitionsFor(scenario)
  const categories = categoriesFor(scenario)
  const taxonomy = registrySchema.parse({
    version: 1, revision: 1, instanceId: scenario === 'empty' ? null : STORY_INSTANCE,
    categories, pending: null,
  })
  const tagIds = new Map<string, string>()
  for (const [key, value] of ruleMap) tagIds.set(key, value.replace(/^native:/, ''))
  const base = adaptFixtureScene(tagIds)
  const performerCount = scenario === 'empty' ? 0 : scenario === 'large' ? 48 : 5
  const performers = buildPerformers(scenario, performerCount, tags.map(tag => tag.id))
  const scenes = buildScenes(scenario, base, tagIds, performers.length)
  const songs = buildSongs(scenario)
  const rules = adaptRules(ruleMap, scenario)
  const queue = buildQueue(scenario)
  const preferences = buildPreferences(scenario, options.theme ?? 'dark', options.density ?? 'compact')
  const searches = buildSearches(scenario, tagIds, performers.length)

  return {
    scenario, scenes, tags, performers, taxonomy, rules, songs: songs.registry,
    queue, preferences, searches, artwork: songs.artwork,
  }
}
