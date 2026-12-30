import { queries } from '../src/adapters/stash/generated'
import { createMockDataset, type MockDataset, type MockPerformer, type MockScenario, type MockScene } from './mockData'

export type SmxMockOptions = {
  scenario?: MockScenario
  delay?: number
  fail?: string | string[]
  theme?: 'dark' | 'light'
  density?: 'compact' | 'comfortable'
}

const operationNames = new Map<string, string>(Object.entries(queries).map(([name, query]) => [query, name]))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
})

const graphql = (data: unknown) => json({ data })

class MockGraphQLError extends Error {}

function array(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  return value === undefined || value === null || value === '' ? [] : [String(value)]
}

function containsText(value: unknown, q: string) {
  return String(value ?? '').toLowerCase().includes(q)
}

function sceneHasAll(ids: string[], values: string[]) {
  if (!values.length) return true
  const set = new Set(ids)
  return values.every(value => set.has(value))
}

function sortScenes(scenes: MockScene[], filter: Record<string, unknown>) {
  const field = String(filter.sort ?? 'id')
  const asc = String(filter.direction ?? 'ASC').toUpperCase() !== 'DESC'
  const sorted = [...scenes]
  sorted.sort((a, b) => {
    let result: number
    if (field === 'title') result = a.title.localeCompare(b.title, 'en') || numeric(a.id) - numeric(b.id)
    else result = numeric(a.id) - numeric(b.id)
    return asc ? result : -result
  })
  return sorted
}

function numeric(value: string) {
  try { return Number(value) } catch { return 0 }
}

function sortNamed<T extends { id: string; name: string }>(rows: T[], filter: Record<string, unknown>) {
  const field = String(filter.sort ?? 'name')
  const asc = String(filter.direction ?? 'ASC').toUpperCase() !== 'DESC'
  return [...rows].sort((a, b) => {
    const result = field === 'id'
      ? numeric(a.id) - numeric(b.id)
      : a.name.localeCompare(b.name, 'en') || numeric(a.id) - numeric(b.id)
    return asc ? result : -result
  })
}

export class MockBackend {
  readonly dataset: MockDataset
  readonly fail: string[]
  readonly failureStatus: number
  readonly delay: number
  disposed = false
  private nextTagId = 1
  private nextPerformerId = 1
  private tagImages = new Map<string, { base64: string; contentType: string }>()
  private performerImages = new Map<string, { base64: string; contentType: string }>()

  constructor(options: SmxMockOptions = {}) {
    const scenario = options.scenario ?? 'default'
    this.dataset = createMockDataset(scenario, { theme: options.theme, density: options.density })
    this.fail = typeof options.fail === 'string' ? [options.fail] : options.fail ?? []
    this.failureStatus = scenario === 'error' ? 503 : scenario === 'permission' ? 403 : 0
    this.delay = options.delay ?? (scenario === 'loading' ? 4000 : 0)
    this.nextTagId = Math.max(0, ...this.dataset.tags.map(tag => numeric(tag.id))) + 1
    this.nextPerformerId = Math.max(0, ...this.dataset.performers.map(person => numeric(person.id))) + 1
  }

  dispose() {
    this.disposed = true
  }

  private matchesFailure(operation: string, label = operation) {
    if (this.failureStatus) return true
    if (!this.fail.length) return false
    const values = [operation, label].map(value => value.toLowerCase())
    return this.fail.some(token => {
      const needle = token.toLowerCase()
      return values.some(value => value === needle || value.includes(needle))
    })
  }

  private async wait(signal?: AbortSignal | null) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    if (!this.delay) return
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', abort)
        resolve()
      }, this.delay)
      const abort = () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      }
      signal?.addEventListener('abort', abort, { once: true })
    })
  }

  private failureResponse() {
    return new Response(null, { status: this.failureStatus || 503 })
  }

  private tagById(id: string) {
    return this.dataset.tags.find(tag => tag.id === id)
  }

  private performerById(id: string) {
    return this.dataset.performers.find(person => person.id === id)
  }

  private sceneById(id: string) {
    return this.dataset.scenes.find(scene => scene.id === id)
  }

  private namedTag(id: string) {
    return { id, name: this.tagById(id)?.name ?? `Tag ${id}` }
  }

  private namedPerformer(id: string) {
    const person = this.performerById(id)
    return {
      id,
      name: person?.name ?? `Performer ${id}`,
      image_path: person?.image_path ?? null,
      gender: person?.gender ?? null,
    }
  }

  private performerProfile(person: MockPerformer) {
    return {
      id: person.id,
      name: person.name,
      image_path: person.image_path,
      gender: person.gender,
      alias_list: [...person.alias_list],
      details: person.details,
      tags: person.tag_ids.map(tagId => {
        const tag = this.tagById(tagId)
        return { id: tagId, name: tag?.name ?? `Tag ${tagId}` }
      }),
      scene_count: this.dataset.scenes.filter(scene => scene.performer_ids.includes(person.id)).length,
      updated_at: person.updated_at,
      custom_fields: { ...person.custom_fields },
    }
  }

  private scenePageRow(scene: MockScene) {
    return {
      id: scene.id,
      title: scene.title,
      date: scene.date,
      files: [{ ...scene.file }],
      tags: scene.tag_ids.map(id => this.namedTag(id)),
      performers: scene.performer_ids.map(id => {
        const person = this.namedPerformer(id)
        return { id: person.id, name: person.name }
      }),
      paths: { screenshot: scene.paths.screenshot },
    }
  }

  private sceneSearchRow(scene: MockScene) {
    return {
      custom_fields: { ...scene.custom_fields },
      id: scene.id,
      title: scene.title,
      date: scene.date,
      files: [{ ...scene.file }],
      tags: scene.tag_ids.map(id => this.namedTag(id)),
      performers: scene.performer_ids.map(id => this.namedPerformer(id)),
      paths: { screenshot: scene.paths.screenshot },
    }
  }

  private sceneDetailRow(scene: MockScene) {
    return {
      id: scene.id,
      updated_at: scene.updated_at,
      title: scene.title,
      date: scene.date,
      details: scene.details ?? '',
      director: scene.director ?? '',
      code: scene.code ?? '',
      rating100: scene.rating100,
      organized: scene.organized,
      urls: [...scene.urls],
      custom_fields: { ...scene.custom_fields },
      files: [{ ...scene.file }],
      tags: scene.tag_ids.map(id => this.namedTag(id)),
      performers: scene.performer_ids.map(id => this.namedPerformer(id)),
      paths: { screenshot: scene.paths.screenshot, stream: scene.paths.stream },
    }
  }

  private filteredScenes(filter: Record<string, unknown> = {}, criteria: Record<string, unknown> = {}) {
    const q = String(filter.q ?? '').trim().toLowerCase()
    const requiredTags = array((criteria.tags as { value?: unknown } | undefined)?.value)
    const requiredPerformers = array((criteria.performers as { value?: unknown } | undefined)?.value)
    const rows = this.dataset.scenes.filter(scene => {
      if (q) {
        const haystack = [
          scene.title, scene.code, scene.details, scene.director, scene.file.basename,
          ...scene.tag_ids.map(id => this.tagById(id)?.name ?? ''),
          ...scene.performer_ids.map(id => this.performerById(id)?.name ?? ''),
        ].map(value => String(value ?? '').toLowerCase()).join(' ')
        if (!haystack.includes(q)) return false
      }
      return sceneHasAll(scene.tag_ids, requiredTags) && sceneHasAll(scene.performer_ids, requiredPerformers)
    })
    return sortScenes(rows, filter)
  }

  private page<T>(rows: T[], filter: Record<string, unknown>) {
    const page = Math.max(1, Number(filter.page ?? 1))
    const perPage = Math.max(1, Number(filter.per_page ?? 40))
    return { count: rows.length, rows: rows.slice((page - 1) * perPage, page * perPage) }
  }

  private applyCustomFields(target: Record<string, unknown>, input: unknown) {
    if (!input || typeof input !== 'object') return
    const update = input as { partial?: Record<string, unknown>; remove?: unknown }
    for (const key of array(update.remove)) delete target[key]
    if (update.partial && typeof update.partial === 'object') {
      for (const [key, value] of Object.entries(update.partial)) target[key] = value
    }
  }

  private imageFromDataUrl(value: unknown) {
    if (typeof value !== 'string') return undefined
    const match = /^data:([^;,]+);base64,(.*)$/s.exec(value)
    if (!match) return { base64: '', contentType: 'image/png' }
    return { base64: match[2], contentType: match[1] || 'image/png' }
  }

  private operation(args: Record<string, unknown>) {
    const mode = String(args.mode ?? '')
    switch (mode) {
      case 'taxonomy.read':
        return this.dataset.taxonomy
      case 'taxonomy.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['taxonomy']
        this.dataset.taxonomy = document
        return document
      }
      case 'songs.read':
        return this.dataset.songs
      case 'songs.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['songs']
        this.dataset.songs = document
        return document
      }
      case 'rules.read':
        return this.dataset.rules
      case 'rules.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['rules']
        this.dataset.rules = document
        return document
      }
      case 'queue.read':
        return this.dataset.queue
      case 'queue.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['queue']
        if (document.revision !== this.dataset.queue.revision + 1) return { conflict: true }
        this.dataset.queue = document
        return document
      }
      case 'preferences.read':
        return this.dataset.preferences
      case 'preferences.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['preferences']
        if (document.revision !== this.dataset.preferences.revision + 1) return { conflict: true }
        this.dataset.preferences = document
        return document
      }
      case 'search.read':
        return this.dataset.searches
      case 'search.commit': {
        const document = JSON.parse(String(args.document)) as MockDataset['searches']
        this.dataset.searches = document
        return document
      }
      case 'artwork.get': {
        const key = String(args.key ?? '')
        const data = this.dataset.artwork.get(key)
        if (data === undefined) throw new Error(`Unknown storybook artwork ${key}`)
        return { data }
      }
      case 'artwork.put': {
        const key = String(args.key ?? '')
        const data = String(args.data ?? '')
        this.dataset.artwork.set(key, data)
        return { key }
      }
      default:
        throw new Error(`Unsupported storybook operation ${mode || '(missing mode)'}`)
    }
  }

  private mutationGraphQL(name: string, variables: Record<string, unknown>) {
    if (name === 'Operation') {
      const args = (variables.args ?? {}) as Record<string, unknown>
      return { runPluginOperation: this.operation(args) }
    }
    if (name === 'TagCreate') {
      const input = (variables.input ?? {}) as { name?: string; description?: string }
      const id = String(this.nextTagId++)
      this.dataset.tags.push({
        id,
        name: String(input.name ?? ''),
        description: input.description ?? null,
        custom_fields: {},
        updated_at: new Date().toISOString(),
        parents: [],
        image_path: null,
        aliases: [],
      })
      return { tagCreate: { id } }
    }
    if (name === 'TagWrite') {
      const input = (variables.input ?? {}) as Record<string, unknown>
      const id = String(input.id ?? '')
      const tag = this.tagById(id)
      if (!tag) throw new MockGraphQLError('TagWrite target not found')
      if (typeof input.name === 'string') tag.name = input.name
      if (typeof input.description === 'string') tag.description = input.description
      if (input.description === null) tag.description = null
      if (typeof input.image === 'string') {
        if (input.image) {
          const image = this.imageFromDataUrl(input.image)
          if (image?.base64) {
            this.tagImages.set(id, image)
            tag.image_path = `/tag/${id}/image`
          }
        } else {
          this.tagImages.delete(id)
          tag.image_path = null
        }
      }
      this.applyCustomFields(tag.custom_fields, input.custom_fields)
      tag.updated_at = new Date().toISOString()
      return { tagUpdate: { id, custom_fields: { ...tag.custom_fields } } }
    }
    if (name === 'SceneWrite') {
      const input = (variables.input ?? {}) as Record<string, unknown>
      const id = String(input.id ?? '')
      const scene = this.sceneById(id)
      if (!scene) throw new MockGraphQLError('SceneWrite target not found')
      for (const key of ['title', 'date', 'details', 'director', 'code', 'rating100', 'organized'] as const) {
        if (key in input) (scene as unknown as Record<string, unknown>)[key] = input[key]
      }
      if (Array.isArray(input.urls)) scene.urls = input.urls.map(String)
      if (Array.isArray(input.tag_ids)) scene.tag_ids = input.tag_ids.map(String)
      if (Array.isArray(input.performer_ids)) scene.performer_ids = input.performer_ids.map(String)
      this.applyCustomFields(scene.custom_fields, input.custom_fields)
      scene.updated_at = new Date().toISOString()
      return { sceneUpdate: { id, custom_fields: { ...scene.custom_fields } } }
    }
    if (name === 'PerformerWrite') {
      const input = (variables.input ?? {}) as Record<string, unknown>
      const id = String(input.id ?? '')
      const person = this.performerById(id)
      if (!person) throw new MockGraphQLError('PerformerWrite target not found')
      if (typeof input.name === 'string') person.name = input.name
      if (typeof input.details === 'string') person.details = input.details
      if (input.gender === null || typeof input.gender === 'string') person.gender = input.gender as string | null
      if (Array.isArray(input.alias_list)) person.alias_list = input.alias_list.map(String)
      if (Array.isArray(input.tag_ids)) person.tag_ids = input.tag_ids.map(String)
      if (typeof input.image === 'string' && input.image) {
        const image = this.imageFromDataUrl(input.image)
        if (image?.base64) {
          this.performerImages.set(id, image)
          person.image_path = `/performer/${id}/image`
        }
      }
      this.applyCustomFields(person.custom_fields, input.custom_fields)
      person.updated_at = new Date().toISOString()
      return { performerUpdate: { id } }
    }
    if (name === 'PerformerCreate') {
      const input = (variables.input ?? {}) as Record<string, unknown>
      const id = String(this.nextPerformerId++)
      const person: MockPerformer = {
        id,
        name: String(input.name ?? ''),
        image_path: null,
        gender: typeof input.gender === 'string' ? input.gender : null,
        alias_list: Array.isArray(input.alias_list) ? input.alias_list.map(String) : [],
        details: typeof input.details === 'string' ? input.details : '',
        tag_ids: Array.isArray(input.tag_ids) ? input.tag_ids.map(String) : [],
        updated_at: new Date().toISOString(),
        custom_fields: {},
      }
      if (input.custom_fields && typeof input.custom_fields === 'object') {
        Object.assign(person.custom_fields, input.custom_fields)
      }
      this.dataset.performers.push(person)
      return { performerCreate: { id } }
    }
    if (name === 'Configure') return { configurePlugin: {} }
    if (name === 'Task') return { runPluginTask: 'storybook-mock' }
    if (name === 'Export') return { exportObjects: JSON.stringify({ version: 1, mock: true }) }
    if (name === 'Import') return { importObjects: 'storybook-mock' }
    throw new Error(`Unsupported storybook mutation ${name}`)
  }

  private queryGraphQL(name: string, variables: Record<string, unknown>) {
    if (name === 'Version') {
      return {
        version: { version: 'v0.32.1', hash: '297623e8a' },
        systemStatus: { appSchema: 86, databaseSchema: 86, databasePath: 'storybook-mock' },
      }
    }
    if (name === 'ScenePage') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const criteria = (variables.criteria ?? {}) as Record<string, unknown>
      const rows = this.filteredScenes(filter, criteria)
      const page = this.page(rows, filter)
      return { findScenes: { count: page.count, scenes: page.rows.map(scene => this.scenePageRow(scene)) } }
    }
    if (name === 'SearchPage') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const criteria = (variables.criteria ?? {}) as Record<string, unknown>
      const rows = this.filteredScenes(filter, criteria)
      const page = this.page(rows, filter)
      return { findScenes: { count: page.count, scenes: page.rows.map(scene => this.sceneSearchRow(scene)) } }
    }
    if (name === 'SceneDetail') {
      const scene = this.sceneById(String(variables.id ?? ''))
      return { findScene: scene ? this.sceneDetailRow(scene) : null }
    }
    if (name === 'CharacterPage') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const rows = sortScenes(this.dataset.scenes, filter)
      const page = this.page(rows, filter)
      return {
        findScenes: {
          count: page.count,
          scenes: page.rows.map(scene => ({
            id: scene.id,
            title: scene.title,
            custom_fields: { ...scene.custom_fields },
            files: [{ id: scene.file.id, basename: scene.file.basename }],
            performers: scene.performer_ids.map(id => this.namedPerformer(id)),
          })),
        },
      }
    }
    if (name === 'SceneTags') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const q = String(filter.q ?? '').trim().toLowerCase()
      const rows = sortNamed(this.dataset.tags.filter(tag => !q || containsText(tag.name, q)), filter)
      const page = this.page(rows, filter)
      return { findTags: { count: page.count, tags: page.rows.map(tag => ({ id: tag.id, name: tag.name })) } }
    }
    if (name === 'ScenePerformers') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const q = String(filter.q ?? '').trim().toLowerCase()
      const rows = sortNamed(this.dataset.performers.filter(person => !q || containsText(person.name, q)), filter)
      const page = this.page(rows, filter)
      return { findPerformers: { count: page.count, performers: page.rows.map(person => this.namedPerformer(person.id)) } }
    }
    if (name === 'ScenePerformer') {
      const person = this.performerById(String(variables.id ?? ''))
      return { findPerformer: person ? this.namedPerformer(person.id) : null }
    }
    if (name === 'PerformerLibrary') {
      const filter = (variables.filter ?? {}) as Record<string, unknown>
      const requestedIds = Array.isArray(variables.ids) ? variables.ids.map(String) : undefined
      const criteria = (variables.criteria ?? {}) as Record<string, unknown>
      let rows = [...this.dataset.performers]
      if (requestedIds) {
        const found = requestedIds.map(id => this.performerById(id))
        if (found.some(person => !person)) throw new MockGraphQLError('PerformerLibrary graph lookup')
        rows = found as MockPerformer[]
      }
      const nameCriterion = criteria.name as { modifier?: string; value?: string } | undefined
      if (nameCriterion?.value !== undefined && String(nameCriterion.modifier ?? 'EQUALS').toUpperCase() === 'EQUALS') {
        rows = rows.filter(person => person.name === nameCriterion.value)
      }
      const customCriteria = Array.isArray(criteria.custom_fields) ? criteria.custom_fields as { field: string; value?: unknown }[] : []
      for (const criterion of customCriteria) {
        const values = array(criterion.value)
        rows = rows.filter(person => values.every(value => person.custom_fields[criterion.field] === value || String(person.custom_fields[criterion.field] ?? '') === value))
      }
      const sorted = sortNamed(rows, filter)
      const page = this.page(sorted, filter)
      return { findPerformers: { count: page.count, performers: page.rows.map(person => this.performerProfile(person)) } }
    }
    if (name === 'PerformerProfile') {
      const person = this.performerById(String(variables.id ?? ''))
      return { findPerformer: person ? this.performerProfile(person) : null }
    }
    if (name === 'TaxonomyTags') {
      const ids = Array.isArray(variables.ids) ? variables.ids.map(String) : undefined
      let rows = ids ? this.dataset.tags.filter(tag => ids.includes(tag.id)) : [...this.dataset.tags]
      rows = sortNamed(rows, { sort: 'id', direction: 'ASC' })
      const pageNumber = Math.max(1, Number(variables.page ?? 1))
      const perPage = 100
      const visible = rows.slice((pageNumber - 1) * perPage, pageNumber * perPage)
      return {
        findTags: {
          count: rows.length,
          tags: visible.map(tag => ({
            id: tag.id,
            name: tag.name,
            description: tag.description,
            image_path: tag.image_path,
            custom_fields: { ...tag.custom_fields },
            updated_at: tag.updated_at,
            parents: tag.parents.map(id => ({ id })),
          })),
        },
      }
    }
    if (name === 'TagAliases') {
      const tag = this.tagById(String(variables.id ?? ''))
      return { findTag: tag ? { id: tag.id, aliases: [...tag.aliases] } : null }
    }
    if (name === 'Links') {
      const tagIds = array(variables.tags)
      const people = array(variables.people)
      const missingTag = tagIds.find(id => !this.tagById(id))
      const missingPerson = people.find(id => !this.performerById(id))
      if (missingTag || missingPerson) throw new MockGraphQLError('Links lookup failed')
      return {
        findTags: { tags: tagIds.map(id => ({ id })) },
        findPerformers: { performers: people.map(id => ({ id, gender: this.performerById(id)?.gender ?? null })) },
      }
    }
    if (name === 'Sync') {
      const scene = this.sceneById(String(variables.scene ?? ''))
      if (!scene) return { findScene: null }
      return {
        findScene: {
          id: scene.id,
          updated_at: scene.updated_at,
          title: scene.title,
          date: scene.date,
          details: scene.details,
          director: scene.director,
          code: scene.code,
          rating100: scene.rating100,
          organized: scene.organized,
          urls: [...scene.urls],
          custom_fields: { ...scene.custom_fields },
          files: [{ id: scene.file.id, duration: scene.file.duration }],
          tags: scene.tag_ids.map(id => ({ id })),
          performers: scene.performer_ids.map(id => ({ id })),
        },
      }
    }
    if (name === 'Snapshot') {
      const scene = this.sceneById(String(variables.scene ?? ''))
      const tag = this.tagById(String(variables.tag ?? ''))
      return {
        findScene: scene ? {
          id: scene.id,
          title: scene.title,
          custom_fields: { ...scene.custom_fields },
          tags: scene.tag_ids.map(id => ({ id })),
          performers: scene.performer_ids.map(id => ({ id })),
          paths: { screenshot: scene.paths.screenshot, stream: scene.paths.stream },
        } : null,
        findTag: tag ? { id: tag.id, name: tag.name, description: tag.description, custom_fields: { ...tag.custom_fields } } : null,
      }
    }
    if (name === 'Settings') return { configuration: { plugins: {} } }
    if (name === 'Matches') return { findTags: { count: 0, tags: [] }, findScenes: { count: 0, scenes: [] } }
    if (name === 'Job') return { findJob: null }
    throw new Error(`Unsupported storybook query ${name}`)
  }

  async graphql(body: string, signal?: AbortSignal | null): Promise<Response> {
    let parsed: { query?: string; variables?: Record<string, unknown> }
    try { parsed = JSON.parse(body) } catch { return graphqlError('Invalid GraphQL JSON') }
    const query = String(parsed.query ?? '')
    const name = operationNames.get(query) ?? /^(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? ''
    const variables = parsed.variables ?? {}
    const label = name === 'Operation' ? `Operation:${String((variables.args as { mode?: unknown } | undefined)?.mode ?? '')}` : name
    await this.wait(signal)
    if (this.disposed) return this.failureResponse()
    if (this.matchesFailure(name || 'unknown', label)) return this.failureResponse()
    try {
      const data = query.trimStart().startsWith('mutation')
        ? this.mutationGraphQL(name, variables)
        : this.queryGraphQL(name, variables)
      return graphql(data)
    } catch (error) {
      if (error instanceof MockGraphQLError) return graphqlError(error.message)
      return graphqlError(error instanceof Error ? error.message : 'Storybook mock error')
    }
  }

  async image(pathname: string, signal?: AbortSignal | null): Promise<Response> {
    await this.wait(signal)
    if (this.disposed) return this.failureResponse()
    if (this.matchesFailure('image', 'image')) {
      return this.failureStatus ? new Response(null, { status: this.failureStatus }) : new Response(null, { status: 404 })
    }
    const tagMatch = /\/tag\/([^/]+)\/image$/.exec(pathname)
    if (tagMatch) {
      const image = this.tagImages.get(tagMatch[1])
      const fallback = this.tagById(tagMatch[1])?.image
      const payload = image ?? fallback
      if (!payload) return new Response(null, { status: 404 })
      return imageResponse(payload)
    }
    const personMatch = /\/performer\/([^/]+)\/image$/.exec(pathname)
    if (personMatch) {
      const image = this.performerImages.get(personMatch[1])
      const fallback = this.performerById(personMatch[1])?.image
      const payload = image ?? fallback
      if (!payload) return new Response(null, { status: 404 })
      return imageResponse(payload)
    }
    return new Response(null, { status: 404 })
  }
}

function imageResponse(payload: { base64: string; contentType: string }) {
  const bytes = Uint8Array.from(atob(payload.base64), char => char.charCodeAt(0))
  return new Response(bytes, { status: 200, headers: { 'Content-Type': payload.contentType } })
}

function graphqlError(message: string) {
  return json({ errors: [{ message }] })
}

let activeBackend: MockBackend | undefined
let fetchInstalled = false

export function configureMockBackend(options: SmxMockOptions = {}) {
  activeBackend?.dispose()
  activeBackend = new MockBackend(options)
  installMockFetch()
  return activeBackend
}

export function activeMockBackend() {
  return activeBackend
}

export function installMockFetch() {
  if (typeof window === 'undefined' || fetchInstalled) return
  fetchInstalled = true
  const host = window as Window & { __smxOriginalFetch?: typeof fetch }
  const original = window.fetch.bind(window)
  host.__smxOriginalFetch = original
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = requestMetadata(input, init)
    const backend = activeBackend
    if (request.mockGraphql) {
      if (!backend) return new Response(null, { status: 503 })
      const body = request.body ?? await readRequestBody(input, init)
      return backend.graphql(body, request.signal)
    }
    if (request.mockMedia) {
      if (!backend) return new Response(null, { status: 404 })
      if (request.pathname.endsWith('/screenshot') || request.pathname.endsWith('/stream')) {
        return new Response(null, { status: 404 })
      }
      return backend.image(request.pathname, request.signal)
    }
    return original(input, init)
  }
}

function requestMetadata(input: RequestInfo | URL, init?: RequestInit) {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  let url: URL
  try { url = new URL(raw, location.href) } catch {
    return { mockGraphql: false, mockMedia: false, pathname: '', signal: init?.signal, body: undefined }
  }
  const sameOrigin = url.origin === location.origin
  const pathname = url.pathname
  const body = typeof init?.body === 'string' ? init.body : undefined
  const signal = init?.signal ?? (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined)
  const mockGraphql = sameOrigin && /\/graphql$/.test(pathname)
  const mockMedia = sameOrigin && (/\/(scene|tag|performer)\/[^/]+\/(screenshot|stream|image)$/.test(pathname))
  return { mockGraphql, mockMedia, pathname, signal, body }
}

async function readRequestBody(input: RequestInfo | URL, init?: RequestInit) {
  if (typeof init?.body === 'string') return init.body
  if (typeof Request !== 'undefined' && input instanceof Request) return input.clone().text()
  return ''
}
