import {test,expect} from '@playwright/test'
import {builtInConfig} from '../../src/core/questionnaire'
import {queries} from '../../src/adapters/stash/generated'
const mode=process.env.SMX_MODE
const base='/plugin/smx/assets/index.html'
test('dashboard and durable queue '+mode,async({page,context})=>{
  test.skip(!mode?.startsWith('m12-'))
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const [first,second]=JSON.parse(process.env.SMX_IDS!) as string[]
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const scene=(id:string)=>page.locator('article[data-scene="'+id+'"]')
  const gql=async(query:string,variables:Record<string,unknown>)=>{
    const response=await page.request.post('/graphql',{data:{query,variables}})
    const body=await response.json()
    expect(body.errors).toBeUndefined()
    return body.data
  }
  const db=process.env.SMX_LAB_DB
  if(!db || !/[\\/]\.dev[\\/]run[\\/]m1-[\w-]+[\\/]database[\\/]stash\.sqlite$/.test(db)) throw Error('Run through m12_probe')
  expect((await gql(queries.Version,{})).systemStatus.databasePath).toBe(db)
  const read=async(id:string)=>(await gql('query($id:ID!){findScene(id:$id){id title organized details custom_fields tags{id} performers{id}}}',{id})).findScene
  const write=async(input:Record<string,unknown>)=>gql('mutation($input:SceneUpdateInput!){sceneUpdate(input:$input){id}}',{input})
  if(mode==='m12-create'){
    const config=structuredClone(builtInConfig)
    config.revision++
    config.questions.push({id:'empty-context',label:'No applicable context',context:'appearance',kind:'review',defaultVisible:false,includeDescendants:false,tagKeys:[],closedWorld:false})
    config.profiles.push({id:'zero',label:'Zero applicable',questions:['empty-context']})
    expect((await gql(queries.Operation,{plugin:'smx',args:{mode:'rules.commit',document:JSON.stringify(config)}})).runPluginOperation).toEqual(config)
  }
  await page.goto(base+'#dashboard')
  await expect(page.getByRole('heading',{name:'Library progress'})).toBeVisible()
  for(const [width,height] of [[1920,1080],[1440,900],[375,900]]){
    await page.setViewportSize({width,height})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.dev/run/m12-dashboard-'+width+'.png'})
  }
  await page.setViewportSize({width:1440,height:900})
  if(mode==='m12-reopen'){
    await button('Resume tagging').click()
    await expect(page).toHaveURL(base+'#guided-tagger/'+second)
    await expect(page.getByRole('button',{name:'Unknown',exact:true})).toBeVisible()
    await expect(page.getByText('Queue 2 / 2',{exact:true})).toBeVisible()
    for(const [width,height] of [[1920,1080],[1440,900],[375,900]]){
      await page.setViewportSize({width,height})
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({path:'.dev/run/m12a2-queue-workspace-'+width+'.png'})
    }
    return
  }
  await page.getByRole('combobox',{name:'Profile',exact:true}).selectOption('zero')
  await expect(page.getByText('Required questions reviewed',{exact:true}).locator('..')).toContainText('N/A')
  await expect(page.getByRole('link',{name:/No applicable questions/})).toContainText('10')
  await page.getByRole('combobox',{name:'Profile',exact:true}).selectOption('quick')
  await expect(page.getByRole('link',{name:/Scenes needing review/})).toContainText('10')
  const a=await read(first),b=await read(second)
  await page.getByRole('link',{name:/Scenes needing review/}).click()
  await expect(scene(first)).toBeVisible()
  await scene(first).getByRole('checkbox').check()
  await scene(second).getByRole('checkbox').check()
  await button('Save queue (2)').click()
  await expect(page.getByLabel('Show')).toHaveValue('queue')
  await expect(scene(first)).toBeVisible()
  await expect(await read(first)).toEqual(a)
  await expect(await read(second)).toEqual(b)
  await scene(first).getByRole('checkbox').check()
  await scene(second).getByRole('checkbox').check()
  await page.getByLabel('Organized').selectOption({label:a.organized?'No':'Yes'})
  await button('Stage selected (2)').click()
  await expect(page.getByText('Commit this scene')).toHaveCount(2)
  await expect(await read(first)).toEqual(a)
  await expect(await read(second)).toEqual(b)
  const writes:string[]=[]
  page.on('request',req=>{if(req.url().endsWith('/graphql')&&req.method()==='POST'&&req.postDataJSON().query.includes('mutation SceneWrite')) writes.push(req.postDataJSON().variables.input.id)})
  const secondApproval=page.getByRole('checkbox',{name:'Commit this scene'}).nth(1)
  await secondApproval.uncheck()
  await button('Commit selected scenes').click()
  await expect(page.getByText('Saved and verified')).toBeVisible()
  expect(await read(second)).toEqual(b)
  expect(writes).toEqual([first])
  await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeEnabled()
  await page.getByRole('checkbox',{name:'Commit this scene'}).check()
  await write({id:second,details:'External edit during review'})
  await button('Commit selected scenes').click()
  await expect(page.getByText(/Scene changed since review/)).toBeVisible()
  expect(await read(first)).toEqual({...a,organized:!a.organized})
  expect(await read(second)).toEqual({...b,details:'External edit during review'})
  await button('Re-stage this scene').click()
  await button('Commit selected scenes').click()
  await expect(page.getByText('Saved and verified')).toHaveCount(2)
  expect(await read(first)).toEqual({...a,organized:!a.organized})
  expect(await read(second)).toEqual({...b,details:'External edit during review',organized:!a.organized})
  await expect(button('Commit selected scenes')).toBeDisabled()
  expect(writes).toEqual([first,second])
  await button('Clear batch').click()
  await scene(first).getByRole('button',{name:/Open|Resume/}).click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+first)
  await expect(page.getByText('Queue 1 / 2',{exact:true})).toBeVisible()
  await button('Unknown').click()
  await button('Review changes').click()
  let failed=false
  await page.route('**/graphql',async route=>{
    if(!failed&&route.request().postDataJSON().query===queries.SceneWrite){failed=true;return route.fulfill({status:503})}
    await route.continue()
  })
  await button('Save & next').click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect((await gql(queries.Operation,{plugin:'smx',args:{mode:'queue.read'}})).runPluginOperation.cursor).toBe(0)
  await page.unroute('**/graphql')
  await button('Review changes').click()
  await button('Save & next').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+second)
  await expect(page.getByText('Queue 2 / 2',{exact:true})).toBeVisible()
  await button('Unknown').click()
  await button('Previous scene').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+first)
  await expect(page.getByText('Queue 1 / 2',{exact:true})).toBeVisible()
  await button('Skip scene').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+second)
  await expect(button('Unknown')).toHaveAttribute('aria-pressed','true')
  await button('Cancel edits').click();await button('Discard edits').click()
  await button('Return to results').click()
  await expect(scene(first)).toContainText('1 unknown')
  await expect(button('Resume tagging')).toBeEnabled()
  for(const [width,height] of [[1920,1080],[1440,900],[375,900]]){
    await page.setViewportSize({width,height})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.dev/run/m12-queue-'+width+'.png'})
  }
})
