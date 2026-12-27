import {test,expect} from '@playwright/test'
import {builtInConfig} from '../../src/core/questionnaire'
import {queries} from '../../src/adapters/stash/generated'
const mode=process.env.SMX_MODE
const base='/plugin/smx/assets/index.html'

test('dashboard and durable queue '+mode,async({page,context})=>{
  test.skip(!mode?.startsWith('m12-'))
  test.setTimeout(90000)
  page.setDefaultTimeout(10000)
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const [first,second]=JSON.parse(process.env.SMX_IDS!) as string[]
  const main=page.getByRole('main')
  const button=(name:string)=>main.getByRole('button',{name,exact:true})
  const link=(name:string|RegExp)=>main.getByRole('link',{name})
  const scene=(id:string)=>page.locator('article[data-scene="'+id+'"]')
  const workRow=(id:string)=>page.locator('article[data-work-id="'+id+'"]')
  const activeRow=(id:string)=>page.locator('article[data-queue-id="'+id+'"]')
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
  const queue=async()=>(await gql(queries.Operation,{plugin:'smx',args:{mode:'queue.read'}})).runPluginOperation
  if(mode==='m12-create'){
    const config=structuredClone(builtInConfig)
    config.revision++
    config.questions.push({id:'empty-context',label:'No applicable context',context:'appearance',kind:'review',defaultVisible:false,includeDescendants:false,tagKeys:[],closedWorld:false})
    config.profiles.push({id:'zero',label:'Zero applicable',questions:['empty-context']})
    expect((await gql(queries.Operation,{plugin:'smx',args:{mode:'rules.commit',document:JSON.stringify(config)}})).runPluginOperation).toEqual(config)
  }
  await page.goto(base+'#dashboard')
  await expect(main.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible()
  await expect(main.getByRole('heading',{name:'Continue tagging',exact:true})).toBeVisible()
  for(const [width,height] of [[1920,1080],[1440,900],[375,812]]){
    await page.setViewportSize({width,height})
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.dev/run/m12-dashboard-'+width+'.png'})
  }
  await page.setViewportSize({width:1440,height:900})
  if(mode==='m12-reopen'){
    await expect(main.getByText('Queue 2 / 2',{exact:false})).toHaveCount(0)
    await main.getByRole('button',{name:'Resume tagging',exact:true}).click()
    await expect(page).toHaveURL(base+'#guided-tagger/'+second)
    await expect(main.getByRole('button',{name:'Unknown',exact:true})).toBeVisible()
    await expect(main.getByText('Queue 2 / 2',{exact:true})).toBeVisible()
    for(const [width,height] of [[1920,1080],[1440,900],[375,812]]){
      await page.setViewportSize({width,height})
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({path:'.dev/run/m12a2-queue-workspace-'+width+'.png'})
    }
    return
  }
  await expect(main.getByRole('heading',{name:'Library review',exact:true})).toBeVisible()
  await expect(main.getByRole('heading',{name:'Review by context',exact:true})).toBeVisible()
  await expect(main.getByRole('heading',{name:'Identification tasks',exact:true})).toBeVisible()
  await expect(main.getByRole('heading',{name:'Scenes needing review',exact:true})).toBeVisible()
  await expect(link('#unknown-characters')).toHaveCount(0)
  await expect(main.getByRole('link',{name:/Unknown Characters/})).toHaveAttribute('href','#unknown-characters')
  await expect(main.getByRole('link',{name:/Unidentified Songs/})).toHaveAttribute('href','#unknown-songs')
  await main.getByRole('combobox',{name:'Profile',exact:true}).selectOption('zero')
  await expect(main.getByRole('link',{name:/Questions reviewed/})).toContainText('N/A')
  await expect(main.getByRole('link',{name:/No applicable questions/})).toContainText('10')
  await main.getByRole('combobox',{name:'Profile',exact:true}).selectOption('quick')
  await expect(main.getByRole('link',{name:/Scenes needing review/})).toContainText('10')
  const a=await read(first),b=await read(second)
  await main.getByRole('link',{name:/Scenes needing review/}).click()
  await expect(page).toHaveURL(/#queue\?filter=pending&profile=quick/)
  await expect(main.getByRole('heading',{name:'Available work',exact:true})).toBeVisible()
  await expect(main.getByRole('heading',{name:'Active queue',exact:true})).toBeVisible()
  await expect(workRow(first)).toBeVisible()
  await workRow(first).getByRole('button',{name:'+ Queue',exact:true}).click()
  await workRow(second).getByRole('button',{name:'+ Queue',exact:true}).click()
  await expect(main.getByLabel('Local queue selection')).toContainText('2 selected for queue')
  await button('Start queue').click()
  const startDialog=page.getByRole('dialog')
  await expect(startDialog).toContainText('2 scenes')
  await startDialog.getByRole('button',{name:'Confirm start',exact:true}).click()
  await expect(page.getByText('Queue replaced and verified.',{exact:true})).toBeVisible()
  const saved=await queue()
  expect(saved).toMatchObject({ids:[first,second],cursor:0,profile:'quick'})
  await expect(activeRow(first)).toBeVisible()
  await expect(activeRow(second)).toBeVisible()
  await expect(activeRow(first)).toContainText('Current')
  expect(await read(first)).toEqual(a)
  expect(await read(second)).toEqual(b)

  await activeRow(first).getByRole('checkbox',{name:/Select .* for Batch Organized/}).check()
  await activeRow(second).getByRole('checkbox',{name:/Select .* for Batch Organized/}).check()
  await main.getByRole('combobox',{name:'Organized',exact:true}).selectOption({label:a.organized?'No':'Yes'})
  await button('Stage selected (2)').click()
  await expect(main.getByText('Commit this scene')).toHaveCount(2)
  expect(await read(first)).toEqual(a)
  expect(await read(second)).toEqual(b)
  const writes:string[]=[]
  page.on('request',req=>{if(req.url().endsWith('/graphql')&&req.method()==='POST'&&req.postDataJSON().query.includes('mutation SceneWrite')) writes.push(req.postDataJSON().variables.input.id)})
  const secondApproval=main.getByRole('checkbox',{name:'Commit this scene'}).nth(1)
  await secondApproval.uncheck()
  await button('Commit selected scenes').click()
  await expect(page.getByText('Saved and verified',{exact:true})).toBeVisible()
  expect(await read(first)).toEqual({...a,organized:!a.organized})
  expect(await read(second)).toEqual(b)
  expect(writes).toEqual([first])
  await expect(main.getByRole('checkbox',{name:'Commit this scene'})).toHaveCount(1)
  await main.getByRole('checkbox',{name:'Commit this scene'}).check()
  await write({id:second,details:'External edit during review'})
  await button('Commit selected scenes').click()
  await expect(page.getByText(/Scene changed since review/)).toBeVisible()
  expect(await read(first)).toEqual({...a,organized:!a.organized})
  expect(await read(second)).toEqual({...b,details:'External edit during review'})
  await button('Re-stage this scene').click()
  await expect(main.getByText('Commit this scene')).toHaveCount(1)
  await button('Commit selected scenes').click()
  await expect(page.getByText('Saved and verified',{exact:true})).toHaveCount(2)
  expect(await read(first)).toEqual({...a,organized:!a.organized})
  expect(await read(second)).toEqual({...b,details:'External edit during review',organized:!a.organized})
  await expect(button('Commit selected scenes')).toBeDisabled()
  expect(writes).toEqual([first,second])
  await button('Clear batch').click()

  await activeRow(first).getByRole('button',{name:'Open',exact:true}).click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+first)
  await expect(main.getByText('Queue 1 / 2',{exact:true})).toBeVisible()
  expect(await queue()).toMatchObject({revision:1,cursor:0})
  await button('Unknown').click()
  await button('Review changes').click()
  let failed=false
  await page.route('**/graphql',async route=>{
    if(!failed&&route.request().postDataJSON().query===queries.SceneWrite){failed=true;return route.fulfill({status:503})}
    await route.continue()
  })
  await button('Save & next').click()
  await expect(main.getByRole('alert')).toBeVisible()
  expect((await queue()).cursor).toBe(0)
  await page.unroute('**/graphql')
  await button('Review changes').click()
  await button('Save & next').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+second)
  await expect(main.getByText('Queue 2 / 2',{exact:true})).toBeVisible()
  await button('Unknown').click()
  await button('Previous scene').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+first)
  await expect(main.getByText('Queue 1 / 2',{exact:true})).toBeVisible()
  await button('Skip scene').click()
  await expect(page).toHaveURL(base+'#guided-tagger/'+second)
  await expect(button('Unknown')).toHaveAttribute('aria-pressed','true')
  await button('Cancel edits').click();await button('Discard edits').click()
  await button('Return to results').click()
  await expect(page).toHaveURL(/#queue/)
  await expect(activeRow(first)).toBeVisible()
  expect(await queue()).toMatchObject({ids:[first,second],cursor:1,profile:'quick'})
  for(const [width,height] of [[1920,1080],[1440,900],[375,900]]){
    await page.setViewportSize({width,height})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.dev/run/m12-queue-'+width+'.png'})
  }
})
