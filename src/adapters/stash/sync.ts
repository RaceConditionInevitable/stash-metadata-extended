import type { Scene } from '../../core/model.ts'
import {
  catalogSchema, planSave, sorted, same, type Snapshot, type Catalog, type Decision
} from '../../core/sync.ts'
import type { adapter } from './probe.ts'

const field = 'smx.scene.v1'
const ids = (rows:{id:string}[]) => sorted(rows.map(row => row.id))
const busy = new Set<string>()

// The registry provider must resolve the active instance and current definitions on every read.
export function synchronizer(api:ReturnType<typeof adapter>, registry:()=>Promise<Catalog>) {
  async function read():Promise<Snapshot> {
    await api('Version',{})
    const catalog = catalogSchema.parse(await registry())
    const {sceneId,fileId,performerIds} = catalog.context
    const {findScene:scene} = await api('Sync',{scene:sceneId})
    const file = scene.files.find(f => f.id === fileId)
    if (scene.id !== sceneId || !file || (catalog.context.durationSeconds !== undefined &&
      catalog.context.durationSeconds !== file.duration)) throw Error('Scene or file changed')
    if (file.duration > 0) catalog.context.durationSeconds = file.duration
    const mapped = sorted(catalog.mappings.map(m => m.tagId))
    const people = sorted(performerIds)
    for (let offset=0; offset<Math.max(mapped.length,people.length); offset+=100) {
      const tags = mapped.slice(offset,offset+100)
      const performers = people.slice(offset,offset+100)
      const links = await api('Links',{tags,people:performers})
      if ((tags.length && !same(ids(links.findTags.tags),tags)) ||
          (performers.length && !same(ids(links.findPerformers.performers),performers)))
        throw Error('Missing native tag or performer')
    }
    const {[field]:value,...other} = scene.custom_fields
    return {...catalog,field:value,tags:ids(scene.tags),performers:ids(scene.performers),
      stamp:scene.updated_at,unrelated:JSON.stringify([scene.title,Object.entries(other).sort(([a],[b]) => a.localeCompare(b))])}
  }

  async function preview(base:Snapshot,draft:Scene,decisions:Decision[] = []) {
    const plan = planSave(base,await read(),draft,decisions)
    const fingerprint = JSON.stringify(plan)
    async function save() {
      if (JSON.stringify(plan) !== fingerprint || plan.status === 'blocked')
        return {status:'blocked' as const,plan}
      const key = JSON.stringify([base.context.instanceId,base.context.sceneId])
      if (busy.has(key)) return {status:'busy' as const}
      busy.add(key)
      try {
        const current = await read()
        const fresh = planSave(base,current,draft,decisions)
        if (JSON.stringify(fresh) !== fingerprint || fresh.status === 'blocked')
          return {status:'review' as const,plan:fresh}
        if (fresh.status === 'noop') return {status:'noop' as const,current}
        const {tagIds,performerIds} = fresh.next.lastProjection
        const value = JSON.stringify(fresh.next)
        let failed = false
        try {
          await api('SceneWrite',{input:{
            id:current.context.sceneId,custom_fields:{partial:{[field]:value}},
            ...(!same(current.tags,tagIds) && {tag_ids:tagIds}),
            ...(!same(current.performers,performerIds) && {performer_ids:performerIds})
          }})
        } catch { failed = true }
        try {
          const observed = await read()
          const expected = {...current,stamp:observed.stamp,field:value,tags:tagIds,performers:performerIds}
          if (same(expected,observed)) return {status:'verified' as const,current:observed,recovered:failed}
          return {status:'inconsistent' as const,observed,expected,failed}
        } catch {
          return {status:'unverified' as const,plan,failed}
        }
      } finally { busy.delete(key) }
    }
    return {plan,save}
  }
  return {read,preview}
}
