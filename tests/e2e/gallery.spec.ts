import {test,expect} from '@playwright/test'
import {queries} from '../../src/adapters/stash/generated'

const mode=process.env.SMX_MODE
test('character gallery '+mode,async({page,context})=>{
  test.skip(!mode?.startsWith('m5a-'))
  test.setTimeout(60000)
  page.setDefaultTimeout(7500)
  const {SMX_LAB_DB:db,SMX_SCENE:scene,SMX_OTHER:other,SMX_LOCAL:id,SMX_VARIANT:look}=process.env
  if(!db || !/[\\/]\.dev[\\/]run[\\/]m1-[\w-]+[\\/]database[\\/]stash\.sqlite$/.test(db) ||
    !scene || !other || !id || !look) throw Error('Run through m5a_probe')
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const version=await page.request.post('/graphql',{data:{query:queries.Version},maxRedirects:0})
  expect((await version.json()).data.systemStatus.databasePath).toBe(db)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  const main=page.getByRole('main')
  const button=(name:string)=>main.getByRole('button',{name,exact:true})
  const url='/plugin/smx/assets/index.html'
  const search=main.getByRole('searchbox')
  const detail='#characters/'+scene+'/'+id
  async function capture(name:string){
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:'.dev/run/m5a-review/'+page.viewportSize()!.width+'-'+name+'.png'})
  }
  await page.setViewportSize({width:1920,height:1080})
  async function denyTaxonomyReadOnce() {
    let denied=false
    await page.route('**/graphql',async route=>{
      const body=route.request().postDataJSON()
      if(!denied&&body?.query===queries.Operation&&body?.variables?.plugin==='smx'&&
        body?.variables?.args?.mode==='taxonomy.read') {
        denied=true
        return route.fulfill({status:403})
      }
      return route.continue()
    })
  }
  if(mode==='m5a-identify') {
    await denyTaxonomyReadOnce()
  }
  await page.goto(url+'#characters/occurrences')
  if(mode==='m5a-identify') {
    await expect(main.getByText(/Permission denied/)).toBeVisible()
    await page.unroute('**/graphql')
    await button('Retry').click()
  }
  await expect(main.getByText('16 characters',{exact:true})).toBeVisible()
  if(mode==='m5a-identify'){
    await button('SMX Bo').locator('img').evaluate(el=>(el as HTMLImageElement).decode())
    await expect(main.getByText('Loading image…')).toHaveCount(0,{timeout:15000})
    await expect(main.getByText('Image unavailable')).toHaveCount(0)
    for(const [width,height] of [[1920,1080],[1440,900],[375,812]]){
      await page.setViewportSize({width,height})
      await capture('gallery')
    }
    await button('Filters (0)').click()
    await main.getByLabel('Multiple appearances').check()
    await page.keyboard.press('Escape')
    await expect(main.getByText('2 characters',{exact:true})).toBeVisible()
    await button('Clear all').click()
    await main.getByLabel('Items per page').selectOption({label:'2 per page'})
    await button('Next').click()
    await expect(main.getByText('Page 2 of 8')).toBeVisible()
    const item=main.locator('article button.item').first()
    await item.press('Enter')
    await button('Return to results').click()
    await expect(main.getByText('Page 2 of 8')).toBeVisible()
    await expect(item).toBeFocused()
    await main.getByLabel('Browse by').selectOption({label:'Appearances'})
    await expect(main.getByText('18 appearances',{exact:true})).toBeVisible()
    await search.fill('Uniform')
    await button('Uniform').press('Enter')
    await expect(page).toHaveURL(url+'#characters/'+other+'/'+id+'/appearances/'+look)
    await expect(main.locator('[data-cover="character"]').first()).toBeVisible()
    await page.goBack()
    await expect(button('Uniform')).toBeFocused()
    await expect(search).toHaveValue('Uniform')
    await page.setViewportSize({width:1440,height:900})
    await main.getByRole('link',{name:'Unknown characters'}).click()
    await expect(main.getByText('15 characters',{exact:true})).toBeVisible()
    await search.fill('Passenger')
    await button('Inspector').click()
    await button('Open details').click()
    await expect(page).toHaveURL(url+detail)
    await button('Blue jacket').press('Enter')
    await expect(page).toHaveURL(url+detail+'/appearances/'+look)
    await expect(main.getByText('0.5–2 s')).toBeVisible()
    await main.getByAltText('Saved frame for Blue jacket').evaluate(el=>(el as HTMLImageElement).decode())
    await capture('variant')
    await page.goBack()
    await button('Identify').click()
    const picker=main.getByRole('searchbox',{name:'Search Performers'}).locator('..')
    await picker.getByRole('button',{name:'SMX Bo',exact:true}).click()
    await button('Cancel edits').click()
    await button('Discard edits').click()
    await page.goBack()
    await expect(main.getByText('Local unknown · Passenger')).toBeVisible()
    await button('Identify').click()
    await picker.getByRole('button',{name:'SMX Bo',exact:true}).click()
    await button('Review changes').click()
    await expect(button('Save changes')).toBeVisible()
    await capture('review')
    await button('Save changes').click()
    await expect(main.getByText('Scene saved and verified.')).toBeVisible()
    await page.goBack()
    await button('Return to results').click()
    await expect(search).toHaveValue('Passenger')
    await expect(main.getByText('No matches.')).toBeVisible()
    await button('Clear all').click()
    await expect(main.getByText('14 characters',{exact:true})).toBeVisible()
  } else {
    await search.fill('SMX Bo')
    await expect(main.getByText('2 characters',{exact:true})).toBeVisible()
    const passenger=main.locator('article').filter({hasText:'Night train'}).getByRole('button',{name:'SMX Bo',exact:true})
    await passenger.press('Enter')
    await page.reload()
    await expect(main.getByText(/Global character · SMX Bo/)).toBeVisible()
    await expect(button('Blue jacket')).toBeVisible()
    await main.getByRole('link',{name:/Source scene/}).click()
    await expect(page).toHaveURL(url+'#scenes/'+scene)
    await expect(main.getByRole('heading',{name:'Night train',exact:true})).toBeVisible()
    await expect(button('Characters (2)')).toBeVisible()
    await expect(main.getByLabel('Overview characters').getByRole('button',{name:'SMX Bo',exact:true})).toBeVisible()
    await page.goBack()
    await button('Return to results').click()
    await expect(passenger).toBeFocused()
    await expect(search).toHaveValue('SMX Bo')
    await page.goto(url+'#unknown-characters')
    await expect(main.getByText('14 characters',{exact:true})).toBeVisible()
    await search.fill('Night train')
    await button('Unknown 2').press('Enter')
    await main.getByRole('link',{name:/Source scene/}).click()
    await expect(main.getByRole('heading',{name:'Night train',exact:true})).toBeVisible()
    await button('Characters (2)').click()
    await expect(button('Unknown 2')).toHaveAttribute('aria-pressed','true')
    await main.getByRole('link',{name:'Open character details'}).click()
    await expect(main.getByText('Local unknown · Unknown 2')).toBeVisible()
    await denyTaxonomyReadOnce()
    await page.goto(url+detail+'/appearances/absent')
    await expect(main.getByText(/Permission denied/)).toBeVisible()
    await page.unroute('**/graphql')
    await button('Retry').click()
    await expect(main.getByText(/Character or appearance not found/)).toBeVisible()
  }
  expect(errors).toEqual([])
})
