import {metadataSchema} from '../../core/sceneEdit.ts'
import { z } from 'zod'
import { queries } from './generated.ts'
import type * as G from './generated.ts'

type Variables = {
  CharacterPage: G.CharacterPageQueryVariables
  SearchPage: G.SearchPageQueryVariables
  ScenePage: G.ScenePageQueryVariables
  SceneDetail: G.SceneDetailQueryVariables
  SceneTags: G.SceneTagsQueryVariables
  ScenePerformer: G.ScenePerformerQueryVariables
  ScenePerformers: G.ScenePerformersQueryVariables
  PerformerLibrary: G.PerformerLibraryQueryVariables
  PerformerProfile: G.PerformerProfileQueryVariables
  PerformerWrite: G.PerformerWriteMutationVariables
  PerformerCreate: G.PerformerCreateMutationVariables
  TaxonomyTags: G.TaxonomyTagsQueryVariables
  TagAliases: G.TagAliasesQueryVariables
  Sync: G.SyncQueryVariables
  Links: G.LinksQueryVariables
  Version: G.VersionQueryVariables
  Snapshot: G.SnapshotQueryVariables
  SceneWrite: G.SceneWriteMutationVariables
  TagWrite: G.TagWriteMutationVariables
  TagCreate: G.TagCreateMutationVariables
  Matches: G.MatchesQueryVariables
  Settings: G.SettingsQueryVariables
  Configure: G.ConfigureMutationVariables
  Operation: G.OperationMutationVariables
  Task: G.TaskMutationVariables
  Export: G.ExportMutationVariables
  Import: G.ImportMutationVariables
  Job: G.JobQueryVariables
}

const id = z.object({ id:z.string() })
const fields = z.record(z.string(),z.unknown())
const entity = id.extend({custom_fields:fields})
const native = z.object({id:z.string().regex(/^[1-9]\d*$/)})
const named = native.extend({name:z.string(),image_path:z.string().nullish(),gender:z.string().nullish()})
const count = z.int().nonnegative()
const performerProfile=named.extend({
  alias_list:z.string().array(),details:z.string().nullish(),tags:named.array(),
  scene_count:count,updated_at:z.string(),custom_fields:fields
})
export type PerformerProfile=z.infer<typeof performerProfile>
const paths = z.object({screenshot:z.string().nullish()})
const scene = native.extend({
  title:z.string().nullish(), date:z.string().nullish(), paths,
  tags:named.array(), performers:named.array(),
  files:native.extend({basename:z.string(),duration:z.number().nonnegative(),width:count,height:count}).array()
})
const editable = {...metadataSchema.shape,updated_at:z.string(),custom_fields:fields}
const sceneDetail = scene.extend({...editable,paths:paths.extend({stream:z.string().nullish()})})
export type Scene = z.infer<typeof scene>
export type SceneDetail = z.infer<typeof sceneDetail>
export type Named = z.infer<typeof named>
const characterSource=native.extend({
  title:scene.shape.title,custom_fields:fields,performers:named.array(),
  files:native.extend({basename:z.string()}).array()
})
export type CharacterSource=z.infer<typeof characterSource>
const result = {
  CharacterPage:z.object({findScenes:z.object({count,scenes:characterSource.array()})}),
  SearchPage:z.object({findScenes:z.object({count,scenes:scene.extend({custom_fields:fields}).array()})}),
  ScenePage:z.object({findScenes:z.object({count,scenes:scene.array()})}),
  SceneDetail:z.object({findScene:sceneDetail.nullable()}),
  SceneTags:z.object({findTags:z.object({count,tags:named.array()})}),
  ScenePerformer:z.object({findPerformer:named.nullable()}),
  ScenePerformers:z.object({findPerformers:z.object({count,performers:named.array()})}),
  PerformerLibrary:z.object({findPerformers:z.object({count,performers:performerProfile.array()})}),
  PerformerProfile:z.object({findPerformer:performerProfile.nullable()}),
  PerformerWrite:z.object({performerUpdate:native}),
  PerformerCreate:z.object({performerCreate:native}),
  TaxonomyTags:z.object({findTags:z.object({count:z.int().nonnegative(),tags:entity.extend({
    name:z.string(),image_path:z.string().nullable().optional(),description:z.string().nullable(),updated_at:z.string(),parents:id.array()
  }).array()})}),
  TagAliases:z.object({findTag:id.extend({aliases:z.string().array()}).nullable()}),
  Sync:z.object({findScene:entity.extend({
    ...editable, tags:id.array(), performers:id.array(),
    files:id.extend({duration:z.number()}).array()
  })}),
  Links:z.object({findTags:z.object({tags:id.array()}),findPerformers:z.object({performers:id.extend({gender:z.string().nullish()}).array()})}),
  Version:z.object({version:z.object({version:z.literal('v0.32.1'),hash:z.literal('297623e8a')}),
    systemStatus:z.object({appSchema:z.literal(86),databaseSchema:z.literal(86),databasePath:z.string()})}),
  Snapshot:z.object({
    findScene:entity.extend({title:z.string().nullable(), tags:id.array(), performers:id.array(),
      paths:z.object({screenshot:z.string().nullable(),stream:z.string().nullable()})}),
    findTag:entity.extend({name:z.string(),description:z.string().nullable()})
  }),
  SceneWrite:z.object({sceneUpdate:entity}),
  TagWrite:z.object({tagUpdate:entity}),
  TagCreate:z.object({tagCreate:id}),
  Matches:z.object({findScenes:z.object({count:z.number(),scenes:id.array()}),
    findTags:z.object({count:z.number(),tags:id.array()})}),
  Settings:z.object({configuration:z.object({plugins:fields})}),
  Configure:z.object({configurePlugin:fields}),
  Operation:z.object({runPluginOperation:z.unknown()}),
  Task:z.object({runPluginTask:z.string()}),
  Import:z.object({importObjects:z.string()}),
  Job:z.object({findJob:id.extend({status:z.string()})}),
  Export:z.object({exportObjects:z.string().nullable()})
} satisfies Record<keyof typeof queries,z.ZodType>

export type Request = {query:string, variables:Record<string,unknown>}
export type Wire = {status:number, body:unknown}

export class ApiError extends Error {}

export function readResponse<K extends keyof Variables>(key:K, wire:Wire): z.output<typeof result[K]> {
  if (wire.status !== 200) throw new ApiError(key+' HTTP '+wire.status)
  const envelope = z.object({errors:z.array(z.unknown()).optional(),data:z.unknown()}).parse(wire.body)
  if (envelope.errors?.length) throw new ApiError(key+' GraphQL errors')
  return result[key].parse(envelope.data) as z.output<typeof result[K]>
}

// Transport is supplied by the isolated test runner. No URL or ambient credentials.
export function adapter(send:(request:Request)=>Promise<Wire>) {
  return async <K extends keyof Variables>(key:K, variables:Variables[K]) =>
    readResponse(key,await send({query:queries[key],variables}))
}

const probeDocument = z.strictObject({version:z.literal(1),value:z.string()})
export function decodeField(raw:unknown) {
  if (typeof raw !== 'string') return {kind:'read-only'} as const
  try {
    const parsed = probeDocument.safeParse(JSON.parse(raw))
    if (parsed.success) return {kind:'valid', document:parsed.data} as const
  } catch { /* Invalid persisted JSON must remain untouched. */ }
  return {kind:'read-only'} as const
}

// A reread detects existing drift. Stash offers no atomic conditional field write.
export function reviewField(original:unknown, latest:unknown) {
  if (latest !== original) return 'conflict'
  return decodeField(latest).kind === 'valid' ? 'unchanged' : 'read-only'
}
