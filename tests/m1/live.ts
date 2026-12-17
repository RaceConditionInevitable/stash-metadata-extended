import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { adapter, ApiError, decodeField, reviewField, readResponse, type Request, type Wire } from '../../src/adapters/stash/probe.ts'
import { queries, type CustomFieldsInput } from '../../src/adapters/stash/generated.ts'

const [stage,scene,tag,second] = process.argv.slice(2)
const lines = createInterface({input:process.stdin})
const iterator = lines[Symbol.asyncIterator]()
async function batch(requests:Request[]):Promise<Wire[]> {
  console.log(JSON.stringify(requests))
  return JSON.parse((await iterator.next()).value!)
}
const api = adapter(async req => (await batch([req]))[0])
const snapshot = () => api('Snapshot',{scene,tag})
const plugin = 'smx'
const settings = async () => (await api('Settings',{plugin})).configuration.plugins
const configure = (input:Record<string,unknown>) => api('Configure',{plugin,input})
const operate = async (args:Record<string,unknown>) => (await api('Operation',{plugin,args})).runPluginOperation
const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const document = JSON.stringify({version:1,value:'M1-test'})
const registry = {sentinel:'other', registry:JSON.stringify({version:1,
  items:Array.from({length:210},(_,id)=>({id,label:'Synthetic '+id,notes:'a'.repeat(100)}))})}
const probes = [1024,65536,262144]

async function fields(kind:'scene'|'tag') {
  const key = 'smx.'+kind+'.v1'
  const write = (custom_fields:CustomFieldsInput) => kind === 'scene' ?
    api('SceneWrite',{input:{id:scene, custom_fields}}) :
    api('TagWrite',{input:{id:tag, custom_fields}})
  const read = async () => {
    const data = await snapshot()
    return (kind === 'scene' ? data.findScene : data.findTag).custom_fields
  }
  assert.deepEqual(await read(),{})
  await write({partial:{sentinel:'other'}})
  await assert.rejects(write({partial:{[key]:{version:1,value:'foo'}}}),ApiError)
  assert.deepEqual(await read(),{sentinel:'other'})
  await write({partial:{[key]:'test'}})
  assert.deepEqual(await read(),{sentinel:'other',[key]:'test'})
  await write({remove:[key]})
  assert.deepEqual(await read(),{sentinel:'other'})
  await write({full:{[key]:'full'}})
  assert.deepEqual(await read(),{[key]:'full'})
  await write({partial:{sentinel:'other'}})
  for(const size of probes) {
    const data = 'x'.repeat(size)
    await write({partial:{[key]:data}})
    assert((await read())[key] === data)
    console.error(kind,'bytes',size)
  }
  for(const bad of ['{','{"version":2,"value":"newer"}']) {
    await write({partial:{[key]:bad}})
    assert.equal(decodeField((await read())[key]).kind,'read-only')
    assert.equal((await read())[key],bad)
  }
  await write({partial:{[key]:document}})
  const clientB = await read()
  await write({partial:{[key]:JSON.stringify({version:1,value:'client A'})}})
  assert.equal(reviewField(clientB[key],(await read())[key]),'conflict')
  // Deliberately replay a stale write on disposable data only.
  await write({partial:{[key]:'client B'}})
  assert.equal((await read())[key],'client B')
  await write({partial:{[key]:document}})
  const matches = await api('Matches',{criterion:{field:key,modifier:'EQUALS',value:[document]}})
  assert.deepEqual(matches.findScenes.scenes,kind === 'scene' ? [{id:scene}] : [])
  assert.deepEqual(matches.findTags.tags,kind === 'tag' ? [{id:tag}] : [])
  console.error(kind,'exact match verified')
}

async function configProbe() {
  console.error('registry payload bytes',Buffer.byteLength(registry.registry))
  await configure(registry)
  const exported = await settings()
  assert.deepEqual(exported,{smx:registry})
  await configure({registry:'changed'})
  assert.deepEqual(await settings(),{smx:{registry:'changed'}})
  await configure({...registry,registry:'client A'})
  await configure({...registry,registry:'client B'})
  assert.deepEqual(await settings(),{smx:{...registry,registry:'client B'}})
  for(const size of probes) {
    const value = 'a'.repeat(size)
    await configure({registry:value})
    assert(((await settings()).smx as typeof registry).registry===value)
    console.error('settings bytes',size)
  }
  await configure(JSON.parse(JSON.stringify(exported.smx)))
}

async function helperProbe() {
  const start = performance.now()
  assert.deepEqual(await operate({mode:'ping'}),{pong:true})
  console.error('ping ms',Math.round(performance.now()-start))
  const request = (value:string) => ({query:queries.Operation,variables:{plugin,args:{
    mode:'write',value,revision:0,image:pixel
  }}})
  const responses = await batch([request('alpha'),request('beta')])
  const results = responses.map(r=>readResponse('Operation',r).runPluginOperation)
  console.error('concurrent helper',results)
  assert.deepEqual(new Set(results),new Set([{conflict:true},{revision:1}]))
  assert.deepEqual(await operate({mode:'write',value:registry.registry,revision:1,image:pixel}),{revision:2})
  const exported = JSON.stringify(await operate({mode:'read'}))
  await operate({mode:'write',value:'alpha',revision:2,image:pixel})
  const restored = JSON.parse(exported)
  assert.deepEqual(await operate({mode:'write',value:restored.value,revision:3,image:restored.image}),{revision:4})
  for(const payload of [{image:'<svg/>'},{image:pixel,path:'../bad'}]) {
    await assert.rejects(operate({mode:'write',value:registry.registry,revision:4,...payload}),ApiError)
  }
  const task = await api('Task',{plugin,name:'Ping'})
  for(let i=0;i<30;i++) {
    await new Promise(resolve=>setTimeout(resolve,300))
    const {findJob} = await api('Job',{input:{id:task.runPluginTask}})
    if(findJob.status === 'FINISHED') return
  }
  throw Error('Plugin task failed or timed out')
}

async function verify() {
  const {findScene:s,findTag:t} = await snapshot()
  assert.deepEqual(s.custom_fields,{'smx.scene.v1':document,sentinel:'other'})
  assert.deepEqual(t.custom_fields,{'smx.tag.v1':document,sentinel:'other'})
  assert.equal(decodeField(s.custom_fields['smx.scene.v1']).kind,'valid')
  assert.deepEqual(s.tags.map(t=>t.id).sort(),[tag,second].sort())
  assert.deepEqual(await settings(),{smx:registry})
  const image = await operate({mode:'read'})
  assert.deepEqual(image,{revision:4,value:registry.registry,image:pixel,
    sha256:createHash('sha256').update(Buffer.from(pixel,'base64')).digest('hex')})
  console.error('verified fields, tags, config, helper and image',stage)
}

async function run() {
  const {version,systemStatus} = await api('Version',{})
  console.error(stage,version.version,version.hash,systemStatus.databaseSchema)
  if (stage === 'write') {
    const before = await snapshot()
    await fields('scene')
    await fields('tag')
    await api('SceneWrite',{input:{id:scene,tag_ids:[...before.findScene.tags.map(t=>t.id),second]}})
    const after = await snapshot()
    assert.equal(after.findScene.title,before.findScene.title)
    assert.deepEqual(after.findScene.performers,before.findScene.performers)
    assert.equal(after.findTag.name,before.findTag.name)
    assert.equal(after.findTag.description,before.findTag.description)
    await configProbe()
    await helperProbe()
    const result = await api('Export',{input:{scenes:{ids:[scene]},tags:{ids:[tag]}}})
    assert(result.exportObjects)
  }
  await verify()
}
try { await run() } finally {lines.close(); process.stdin.destroy()}
