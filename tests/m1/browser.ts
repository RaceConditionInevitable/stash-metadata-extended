import {resolve,dirname,basename,join} from 'node:path'
import { readFile, realpath } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { chromium } from '@playwright/test'
import { queries, type ImportMutationVariables } from '../../src/adapters/stash/generated.ts'
import { readResponse } from '../../src/adapters/stash/probe.ts'

const origin = 'http://127.0.0.1:9998'
const url = origin + '/plugin/smx/assets/index.html'
const [scene,tag,archive] = process.argv.slice(2)
const lab = dirname(dirname(archive))
assert(dirname(lab) === resolve('.dev/run') && /^m1-[a-z0-9_-]+$/.test(basename(lab)))
assert(archive === join(lab,'run/objects.zip') && await realpath(archive) === archive)
assert.equal(await readFile(join(lab,'owner'),'utf8'),resolve('.'))
assert.equal((await readFile(join(lab,'m1-only'))).length,0)
const secret = process.env.SMX_TEST_SECRET
assert(secret)
delete process.env.SMX_TEST_SECRET
const browser = await chromium.launch({channel: process.platform === 'win32' ? 'msedge' : undefined,args:['--disable-background-networking','--no-proxy-server']})
try {
  const page = await browser.newPage({serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort())
  const post = (query:string, variables:Record<string,unknown>) =>
    page.request.post(origin+'/graphql',{data:{query,variables},maxRedirects:0})
  const read = () => post(queries.Operation,{plugin:'smx', args:{mode:'read'}})
  const denied = await read()
  console.error('unauthenticated operation HTTP',denied.status())
  assert([302,401,403].includes(denied.status()))
  await page.goto(url)
  assert.equal(new URL(page.url()).pathname,'/login')
  await page.locator('input[type=text]').first().fill('smx-test')
  await page.locator('input[type=password]').fill(secret)
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL(u => !u.pathname.includes('login'))
  await page.goto(url)
  await page.locator('h1').waitFor()
  const version = await post(queries.Version,{})
  const {systemStatus} = readResponse('Version',{status:version.status(),body:await version.json()})
  assert.equal(systemStatus.databasePath,join(lab,'database/stash.sqlite'))
  const response = await read()
  const {runPluginOperation} = readResponse('Operation',{status:response.status(),body:await response.json()})
  const {image:png} = z.object({image:z.base64().max(128)}).parse(runPluginOperation)
  const snapshot = await post(queries.Snapshot,{scene,tag})
  const {findScene,findTag} = readResponse('Snapshot',{status:snapshot.status(),body:await snapshot.json()})
  const stream = findScene.paths.stream
  assert.equal(findTag.custom_fields.sentinel,'other')
  assert.equal(findScene.custom_fields.sentinel,'other')
  assert(stream && new URL(stream).origin === origin)
  const capture = await page.evaluate(async ({png,stream}) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    const video = document.createElement('video')
    video.muted = true
    video.src = stream
    document.body.append(video)
    const ready = new Promise<void>((resolve,reject) => {
      video.onerror = () => reject(new Error('Video error '+video.error?.code))
      video.onseeked = () => resolve()
      video.onloadedmetadata = () => { video.currentTime = 1 }
      setTimeout(()=>reject(new Error('Seek timeout')),8000)
    })
    await ready
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video,0,0)
    const blob = await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
    return {image:image.width, width:canvas.width,height:canvas.height,time:video.currentTime,
      type:blob?.type,size:blob?.size}
  },{png,stream})
  console.error('authenticated helper, image and frame',capture)
  assert(capture.image===1 && capture.width===320 && capture.height===180 && capture.type==='image/png' && capture.size)
  // Import only the archive from this run. Remove the two probe fields first
  // so a no-op import cannot be mistaken for a successful round trip.
  const sceneWrite = await post(queries.SceneWrite,{input:{id:scene,custom_fields:{remove:['smx.scene.v1']}}})
  const tagWrite = await post(queries.TagWrite,{input:{id:tag,custom_fields:{remove:['smx.tag.v1']}}})
  assert.deepEqual(readResponse('SceneWrite',{status:sceneWrite.status(),body:await sceneWrite.json()}).sceneUpdate.custom_fields,{sentinel:'other'})
  assert.deepEqual(readResponse('TagWrite',{status:tagWrite.status(),body:await tagWrite.json()}).tagUpdate.custom_fields,{sentinel:'other'})
  const variables:ImportMutationVariables = {input:{file:null,duplicateBehaviour:'OVERWRITE',missingRefBehaviour:'IGNORE'}}
  const upload = await page.request.post(origin+'/graphql',{maxRedirects:0,multipart:{
    operations:JSON.stringify({query:queries.Import,variables}),
    map:JSON.stringify({file:['variables.input.file']}),
    file: {name:'objects.zip',mimeType:'application/zip',buffer:await readFile(archive)}
  }})
  const {importObjects} = readResponse('Import',{status:upload.status(),body:await upload.json()})
  for(let i=0;i<30;i++) {
    await new Promise(resolve=>setTimeout(resolve,300))
    const job = await post(queries.Job,{input:{id:importObjects}})
    const {findJob} = readResponse('Job',{status:job.status(),body:await job.json()})
    if (findJob.status === 'FINISHED') break
    assert(!['FAILED','CANCELLED'].includes(findJob.status) && i<29)
  }
  const check = await post(queries.Snapshot,{scene,tag})
  const data = readResponse('Snapshot',{status:check.status(),body:await check.json()})
  assert.deepEqual(data.findScene.custom_fields,findScene.custom_fields)
  assert.deepEqual(data.findTag.custom_fields,findTag.custom_fields)
  console.error('native ZIP import keys',Object.keys(data.findScene.custom_fields),Object.keys(data.findTag.custom_fields))
} finally {
  await browser.close()
}
