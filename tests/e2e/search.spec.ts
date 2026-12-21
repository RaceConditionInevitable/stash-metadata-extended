import {test,expect} from '@playwright/test'
import {queries} from '../../src/adapters/stash/generated'

const mode=process.env.SMX_MODE
test('contextual search '+mode,async({page,context})=>{
  test.skip(!mode?.startsWith('m9-'))
  test.setTimeout(60000)
  page.setDefaultTimeout(6000)
  const db=process.env.SMX_LAB_DB
  if(!db || !/[\\/]\.dev[\\/]run[\\/]m1-[\w-]+[\\/]database[\\/]stash\.sqlite$/.test(db))
    throw Error('Run through m9_probe')
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const version=await page.request.post('/graphql',{data:{query:queries.Version},maxRedirects:0})
  expect((await version.json()).data.systemStatus.databasePath).toBe(db)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  const ids:string[]=JSON.parse(process.env.SMX_IDS!)
  const tags=JSON.parse(process.env.SMX_TAGS!)
  const main=page.getByRole('main')
  const button=(name:string)=>main.getByRole('button',{name,exact:true})
  const select=(name:string,value:string)=>main.getByRole('combobox',{name,exact:true}).selectOption(value)
  const open=()=>main.getByRole('button',{name:/^Filters \(/}).click()
  const apply=()=>button('Apply filters').click()
  const add=async(name:string,role?:string)=>{
    await select('Contextual tag',tags[name])
    if(role) await select('Role',role)
    await button('Add condition').click()
  }
  const base='/plugin/smx/assets/index.html'
  const results=async(expected:number[])=>{
    await expect.poll(()=>main.locator('[id^="scene-"]').evaluateAll(nodes=>nodes.map(n=>n.id))).toEqual(expected.map(i=>'scene-'+ids[i]))
  }
  const confirm=(name:string)=>page.getByRole('dialog').getByRole('button',{name,exact:true}).click()
  if(mode==='m9-create'){
    await page.goto(base+'#scenes')
    await open()
    await button('Contextual search (0)').click()
    await add('Glasses')
    await add('Hair')
    const candidate=page.waitForResponse(r=>r.url().endsWith('/graphql') && r.request().postDataJSON()?.query===queries.SearchPage)
    await apply()
    const response=await candidate
    const request=response.request()
    expect(request.postDataJSON().variables.criteria).toEqual({})
    await results([0,2,5])
    console.log('M9 candidate',ids.length,request.timing().responseEnd,'ms',(await response.body()).length,'bytes')
    await button('Save search').click()
    await main.getByLabel('Search name').fill('Together')
    await button('Save as new').click()
    await confirm('Save')
    await expect(main.getByText('Saved filters updated.')).toBeVisible()
    for(const [scope,count] of [['character',4],['scene',5]] as const){
      await open()
      await select('Match within',scope)
      await apply()
      await expect(main.getByText(count+' results')).toBeVisible()
    }
    for(const role of ['winner','loser']){
      await button('Clear all').click()
      await open()
      await add('Defeats',role)
      await select('Condition','gender')
      await main.getByLabel('Gender',{exact:true}).fill('Female')
      await button('Add condition').click()
      await apply()
      await expect(main.getByText(role==='winner'?'1 result':'0 results',{exact:true})).toBeVisible()
    }
    for(const kind of ['without','missing']){
      await button('Clear all').click()
      await open()
      await select('Condition',kind)
      await add('Glasses')
      await apply()
      await expect(main.getByText(kind==='without'?'1 result':ids.length+' results',{exact:true})).toBeVisible()
    }
  } else {
    await page.goto(base+'#saved-filters')
    await button('Edit name').click()
    await main.getByLabel('New name').fill('Both')
    await button('Rename').click()
    await confirm('Rename')
    await expect(main.getByText('Both',{exact:true})).toBeVisible()
    await button('Apply').click()
    await results([0,2,5])
    await select('Scenes per page','2')
    await results([0,2])
    await button('Next').click()
    await results([5])
    await main.locator('article button.item').first().click()
    await main.getByLabel('Scene player').evaluate(el=>(el as HTMLVideoElement).play())
    await page.goBack()
    await results([5])
    await open()
    for(const width of [1920,1440,375]){
      await page.setViewportSize({width,height:width===1920?1080:900})
      await expect(button('Contextual search (2)')).toBeVisible()
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
      await page.screenshot({path:'.dev/run/m9-review/'+width+'.png'})
    }
    await page.keyboard.press('Escape')
    await button('Save search').click()
    await button('Update').click()
    await confirm('Update')
    await expect(main.getByText('Saved filters updated.')).toBeVisible()
    await page.goto(base+'#saved-filters')
    // Simulate a tag deleted since the last save without editing the native library.
    await page.route('**/graphql',async route=>{
      if(route.request().postDataJSON().query!==queries.TaxonomyTags) return route.fallback()
      const response=await route.fetch({maxRedirects:0})
      const json=await response.json()
      const list=json.data.findTags
      list.tags=list.tags.filter((t:{id:string})=>t.id!==tags.Glasses)
      list.count=list.tags.length
      await route.fulfill({response,json})
    })
    await button('Apply').click()
    await expect(main.getByRole('alert')).toContainText('Missing tag')
    await page.goBack()
    await button('Delete').click()
    await confirm('Delete')
    await expect(main.getByText(/Save a search from Scenes/)).toBeVisible()
  }
  expect(errors).toEqual([])
})
