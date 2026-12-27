import { afterEach, describe, expect, test, vi } from 'vitest'
import { MockBackend } from '../../.storybook/mockBackend'
import { createMockDataset, STORY_PNG_KEY } from '../../.storybook/mockData'
import { preferencesState } from '../../src/adapters/stash/preferences'
import { characterLibrary } from '../../src/adapters/stash/characters'
import { performerRepository, profileFields } from '../../src/adapters/stash/performers'
import { queueState, progressRows, stageOrganized } from '../../src/adapters/stash/queue'
import { readRules, ruleLibrary } from '../../src/adapters/stash/rules'
import { sceneReader } from '../../src/adapters/stash/scenes'
import { savedSearches } from '../../src/adapters/stash/search'
import { songs, soundtrackScenes } from '../../src/adapters/stash/songs'
import { stashTransport, taxonomyRepository } from '../../src/adapters/stash/taxonomy'
import { paths } from '../../src/ui/taxonomy/catalog'

function install(backend: MockBackend) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, 'http://localhost:3000/')
    if (/\/graphql$/.test(url.pathname)) {
      const body = typeof init?.body === 'string' ? init.body : input instanceof Request ? await input.clone().text() : ''
      return backend.graphql(body, init?.signal)
    }
    return backend.image(url.pathname, init?.signal)
  })
  return backend
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Storybook fixture-backed mock backend', () => {
  test('serves a coherent linked dataset through the production adapters', async () => {
    const backend = install(new MockBackend())
    const snapshot = await taxonomyRepository(stashTransport(), paths).read()
    expect(snapshot.categories.length).toBeGreaterThan(10)
    expect(snapshot.tags.length).toBeGreaterThan(10)
    expect(snapshot.tags.find(tag => tag.name === 'Glasses')?.extension?.signatures.length).toBe(1)

    const library = await performerRepository(new AbortController().signal).all()
    expect(library.length).toBeGreaterThanOrEqual(5)
    expect(library[0]).toMatchObject({ id: '1', name: library[0].name })
    expect(library[0].scene_count).toBeGreaterThan(0)

    const occurrences = await (await characterLibrary(new AbortController().signal)).scan(() => {})
    expect(occurrences.rows.length).toBeGreaterThan(0)
    expect(occurrences.rows.some(row => row.character.performerId === '1')).toBe(true)
    expect(occurrences.rows.some(row => row.character.identityStatus === 'unknown')).toBe(true)

    const reader = sceneReader(new AbortController().signal)
    const page = await reader.page({ search: 'Night', sort: 'Newest ID', page: 1, limit: 5, tags: [], performers: [] })
    expect(page.count).toBeGreaterThanOrEqual(1)
    expect(page.scenes.find(scene => scene.id === '1')?.title).toBe('Night Signal')
    const detail = await reader.detail('1')
    expect(detail?.title).toBe('Night Signal')

    const catalog = await songs()
    expect(catalog.songs.length).toBeGreaterThanOrEqual(2)
    expect(catalog.songs.some(song => song.artwork === STORY_PNG_KEY)).toBe(true)
    const usage = await soundtrackScenes(new AbortController().signal, { instanceId: snapshot.registry.instanceId, registry: catalog })
    expect(usage.rows.length).toBeGreaterThan(0)
    expect(usage.rows.some(row => row.doc.songUsages.some(item => item.recordingId === 'rec-1'))).toBe(true)
  })

  test('exposes rules, queue, preferences, saved searches and progress through helper operations', async () => {
    install(new MockBackend())
    const signal = new AbortController().signal
    const config = await readRules(signal)
    expect(config.profiles.map(profile => profile.id)).toEqual(['quick', 'detailed'])
    expect(config.questions.some(question => question.id === 'eyewear-subtype')).toBe(true)
    const references = await ruleLibrary(paths, signal)
    expect(references.definitions.some(definition => definition.key.startsWith('native:'))).toBe(true)

    const queue = await queueState(signal)
    expect(queue.ids).toEqual(['1', '3', '4'])
    expect(queue.cursor).toBe(0)

    const preferences = await preferencesState(signal)
    expect(preferences.revision).toBe(0)
    expect(preferences.values.display.theme).toBe('dark')

    const saved = await savedSearches(undefined, signal)
    expect(saved.items.map(item => item.name)).toEqual(['Recent scenes', 'Glasses scenes'])

    const progress = await progressRows(paths, 'quick', config, signal, () => {})
    expect(progress.rows.length).toBe(6)
    expect(progress.rows.some(row => row.summary?.pending.length === 0)).toBe(true)
    expect(progress.rows.some(row => (row.summary?.pending.length ?? 0) > 0)).toBe(true)
  })

  test('supports local mock mutations and isolated state per backend', async () => {
    const backend = install(new MockBackend())
    const signal = new AbortController().signal
    const updated = await queueState(signal, { version: 1, revision: 3, profile: 'detailed', ids: ['1'], cursor: 0 })
    expect(updated.revision).toBe(3)
    expect((await queueState(signal)).profile).toBe('detailed')

    const preferences = await preferencesState(signal)
    const saved = await preferencesState(signal, {
      ...preferences,
      revision: 1,
      values: { ...preferences.values, tagging: { ...preferences.values.tagging, profile: 'detailed' } },
    })
    expect(saved.revision).toBe(1)
    expect((await preferencesState(signal)).values.tagging.profile).toBe('detailed')

    const scene = await sceneReader(signal).detail('1')
    expect(scene).toBeTruthy()
    const staged = await stageOrganized('1', true, signal)
    await staged.save()
    expect((await sceneReader(signal).detail('1'))?.organized).toBe(true)
    const people = performerRepository(signal)
    const before = await people.get('1')
    expect(before).toBeTruthy()
    if (before) {
      const savedPerson = await people.save(before, { ...profileFields(before), name: 'Rin Story' }, {})
      expect(savedPerson.name).toBe('Rin Story')
    }
    const backendBody = JSON.stringify({ query: 'unknown' })
    expect((await backend.graphql(backendBody)).status).toBe(200)

    const fresh = new MockBackend()
    expect(fresh.dataset.queue.revision).toBe(2)
    expect(fresh.dataset.preferences.revision).toBe(0)
    backend.dispose()
    expect((await backend.graphql(JSON.stringify({ query: 'query Version { version { version } }' }))).status).toBe(503)
  })

  test('provides large, empty and missing representative datasets', () => {
    const large = createMockDataset('large')
    expect(large.scenes).toHaveLength(105)
    expect(large.performers).toHaveLength(48)
    expect(large.tags.length).toBeGreaterThan(100)
    const empty = createMockDataset('empty')
    expect(empty.scenes).toHaveLength(0)
    expect(empty.performers).toHaveLength(0)
    expect(empty.tags).toHaveLength(0)
    const missing = createMockDataset('missing')
    expect(missing.scenes.some(scene => scene.title === 'Malformed scene document')).toBe(true)
    expect(missing.scenes.some(scene => scene.title === 'Scene with a missing native performer')).toBe(true)
  })
})
