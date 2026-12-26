import assert from 'node:assert/strict'
import { createInterface } from 'node:readline'
import { adapter,type Request,type Wire } from '../../src/adapters/stash/probe.ts'
import { queries } from '../../src/adapters/stash/generated.ts'
import { synchronizer } from '../../src/adapters/stash/sync.ts'
import { openScene, sorted } from '../../src/core/sync.ts'
import { sample,twoWearers } from './sample.ts'

const [,scene,original,extra,person] = process.argv.slice(2)
const lines = createInterface({input:process.stdin})
const iterator = lines[Symbol.asyncIterator]()
async function send(req:Request):Promise<Wire> {
  console.log(JSON.stringify([req]))
  return JSON.parse((await iterator.next()).value!)[0]
}
const api = adapter(send)
const before = (await api('Sync',{scene})).findScene
const {context,mappings} = sample(scene,before.files[0].id,extra,person)
const registry = async () => ({context,mappings})
let writes = 0
let mode = 'normal'
const sync = synchronizer(adapter(async req=>{
  if (req.query !== queries.SceneWrite) return send(req)
  writes++
  if (mode === 'partial') {
    await api('SceneWrite',{input:{id:scene,tag_ids:sorted([original,extra])}})
    throw Error('Interrupted after tags')
  }
  const reply = await send(req)
  if (mode === 'lost') throw Error('Lost acknowledgement')
  return reply
}),registry)
const sentinel = {sentinel:'other'}
await api('SceneWrite',{input:{id:scene,custom_fields:{partial:sentinel}}})
const base = await sync.read()
assert.deepEqual(base.tags,[original])
const draft = twoWearers(base)
const stale = await sync.preview(base,draft)
await api('SceneWrite',{input:{id:scene,custom_fields:{partial:{other:'classic'}}}})
assert.equal((await stale.save()).status,'review')
assert.equal(writes,0)
const fresh = await sync.read()
const cancelled = await sync.preview(fresh,twoWearers(fresh))
cancelled.plan.draft.assignments.pop()
assert.equal((await cancelled.save()).status,'blocked')
assert.equal(writes,0)
const missing = synchronizer(api,async () => ({context,mappings:[{...mappings[0],tagId:'999999999'}]}))
await assert.rejects(missing.read(),/Links GraphQL errors/)
const commit = await sync.preview(fresh,draft)
const pending = commit.save()
assert.equal((await commit.save()).status,'busy')
assert.equal((await pending).status,'verified')
assert.equal(writes,1)
const saved = await sync.read()
assert.deepEqual(saved.tags,sorted([original,extra]))
assert.deepEqual(saved.performers,sorted([...base.performers,person]))
const edit = openScene(saved)
assert.equal((await (await sync.preview(saved,edit)).save()).status,'noop')
assert.equal(writes,1)
edit.assignments.pop()
mode='lost'
const recovered = await (await sync.preview(saved,edit)).save()
assert(recovered.status === 'verified' && recovered.recovered)
assert.deepEqual(recovered.current.tags,saved.tags)
assert.equal(writes,2)
mode='normal'
const one = recovered.current
const remove = openScene(one)
remove.assignments=[]
assert.equal((await (await sync.preview(one,remove)).save()).status,'blocked')
assert.equal(writes,2)
const removal = await sync.preview(one,remove,[{action:'remove',kind:'tag',nativeId:extra}])
assert.equal((await removal.save()).status,'verified')
const cleared = await sync.read()
assert.deepEqual(cleared.tags,[original])
await assert.rejects(api('SceneWrite',{input:{id:scene,tag_ids:[extra],performer_ids:['999999999'],
  custom_fields:{partial:{sentinel:'changed'}}}}))
assert.deepEqual(await sync.read(),cleared)
mode='partial'
const partial = openScene(cleared)
partial.assignments=draft.assignments
const failed = await (await sync.preview(cleared,partial)).save()
assert(failed.status === 'inconsistent')
assert.equal(writes,4)
assert.equal(failed.observed.field,cleared.field)
mode='normal'
const repair = await sync.preview(failed.observed,partial)
assert.deepEqual(repair.plan.tags?.retain,saved.tags)
assert.equal((await repair.save()).status,'verified')
await api('SceneWrite',{input:{id:scene,tag_ids:[original]}})
const drift = await sync.read()
assert.equal((await (await sync.preview(drift,openScene(drift))).save()).status,'blocked')
assert.equal(writes,5)
const final = (await api('Sync',{scene})).findScene
assert.equal(final.title,before.title)
assert.equal(final.custom_fields.sentinel,'other')
assert.equal(final.custom_fields.other,'classic')
assert.deepEqual(sorted(final.performers.map(p=>p.id)),saved.performers)
console.error('Verified stale, combined save, noop, lost reply, removal, rollback, partial recovery and drift')
lines.close()
