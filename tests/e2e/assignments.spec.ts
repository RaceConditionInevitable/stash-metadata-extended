import {test,expect} from '@playwright/test'
import {queries} from '../../src/adapters/stash/generated'

const mode=process.env.SMX_MODE
test('contextual assignments '+mode,async({page,context})=>{
  test.skip(mode!=='m6' && mode!=='m6-remove')
  test.setTimeout(60000)
  page.setDefaultTimeout(5000)
  const db=process.env.SMX_LAB_DB,id=process.env.SMX_SCENE
  if(!db || !/[\\/]\.dev[\\/]run[\\/]m1-[\w-]+[\\/]database[\\/]stash\.sqlite$/.test(db) || !id || !/^\d+$/.test(id))
    throw Error('Run through m6_probe')
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const version=await page.request.post('/graphql',{data:{query:queries.Version},maxRedirects:0})
  expect((await version.json()).data.systemStatus.databasePath).toBe(db)
  const main=page.getByRole('main')
  const button=(name:string)=>main.getByRole('button',{name,exact:true})
  const url='/plugin/smx/assets/index.html#scenes/'+id
  const facts=main.locator('[data-fact]')
  const save=async()=>{
    await button('Review changes').click()
    await button('Save changes').click()
    await expect(main.getByText('Scene saved and verified.')).toBeVisible()
  }
  if(mode==='m6-remove'){
    const character='/plugin/smx/assets/index.html#characters/'+id+'/'+process.env.SMX_CHARACTER
    await page.goto(character+'/appearances/'+process.env.SMX_LOOK)
    await expect(facts).toHaveCount(1)
    await expect(facts.first()).toContainText('Glasses')
    await page.goto(character)
    await main.getByRole('link',{name:/Defeated by/}).first().click()
    await expect(page).toHaveURL(url+'/assignments/'+process.env.SMX_FACT)
    await expect(facts.nth(4)).toBeFocused()
    await facts.nth(4).getByRole('button',{name:'Edit assignment'}).click()
    await button('Remove assignment').click()
    await save()
    await expect(facts).toHaveCount(6)
    // Removing the final contextual owner is a separate, reversible decision.
    await facts.first().getByRole('button',{name:'Edit assignment'}).click()
    await button('Remove assignment').click()
    await expect(facts).toHaveCount(5)
    await facts.first().getByRole('button',{name:'Edit assignment'}).click()
    await button('Remove assignment').click()
    await button('Review changes').click()
    const saveButton=button('Save changes')
    await expect(saveButton).toBeDisabled()
    const removeLink=main.getByRole('radio',{name:'Remove last native link',exact:true})
    const keepLink=main.getByRole('radio',{name:'Keep as external',exact:true})
    await expect(removeLink).not.toBeChecked()
    await expect(keepLink).not.toBeChecked()
    await expect(removeLink.locator('..')).toHaveCSS('color','rgb(215, 125, 121)')
    await expect(keepLink.locator('..')).toHaveCSS('color','rgb(128, 183, 157)')
    const affected=removeLink.locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," link-change ")]')
    await expect(affected.locator('p')).toBeVisible()
    for(const [width,height] of [[1920,1080],[1440,900],[375,812]]){
      await page.setViewportSize({width,height})
      await affected.scrollIntoViewIfNeeded()
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
      await page.screenshot({path:'.dev/run/m6-review/link-choice-'+width+'.png'})
    }
    await page.setViewportSize({width:1440,height:900})
    await affected.scrollIntoViewIfNeeded()
    const [lineBox,choiceBox]=await Promise.all([affected.locator('p').boundingBox(),affected.locator('.link-choice').boundingBox()])
    expect(choiceBox!.x).toBeGreaterThan(lineBox!.x)
    await expect(main.getByText(/Choose how to handle 1 affected native link before saving/)).toBeVisible()
    await removeLink.check()
    await expect(saveButton).toBeEnabled()
    await expect(main.getByText(/Remove · Glasses/)).toBeVisible()
    await expect(main.getByRole('radio',{name:'Remove last native link',exact:true})).toBeChecked()
    await keepLink.check()
    await expect(saveButton).toBeEnabled()
    await expect(main.getByText(/Keep · Glasses/)).toBeVisible()
    await expect(main.getByRole('radio',{name:'Keep as external',exact:true})).toBeChecked()
    await main.getByRole('radio',{name:'Remove last native link',exact:true}).check()
    await expect(main.getByText(/Remove · Glasses/)).toBeVisible()
    await button('Back to editing').click()
    await button('Cancel edits').click()
    await button('Discard edits').click()
    await expect(facts).toHaveCount(6)
    await expect(page.getByRole('navigation',{name:'SMX'}).locator('[aria-current=page]')).toHaveText('Scenes')
    await page.getByRole('link',{name:'Classic Stash',exact:true}).click()
    await expect(page).toHaveURL('/')
    return
  }
  await page.goto(url)
  await button('Edit scene').press('Enter')
  await expect(main.getByRole('button',{name:/^Assignments/})).toHaveCount(0)
  await button('Relationships').click()
  async function capture(name:string){
    for(const [width,height] of [[1920,1080],[1440,900]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0))
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({path:'.dev/run/m12a2-correction/'+name+'-'+width+'.png'})
    }
  }
  async function add(name:string){
    const tag=name==='wearer'?'Glasses':name==='directional'?'Defeat':'Fighting'
    await button('Add assignment').click()
    await main.getByRole('searchbox',{name:'Find tags or categories'}).fill(tag)
    await main.getByRole('button',{name:new RegExp('^Select tag '+tag+' ')}).click()
    if(name==='directional')await capture('relationship-picker')
    await main.getByRole('button',{name:new RegExp('^'+name+' ')}).click()
  }
  const chooseRole=async(role:string)=>{
    await main.locator('[data-fact] .role-title').filter({hasText:role}).click()
  }
  const pick=async(role:string,index:number)=>{
    await chooseRole(role)
    await main.getByRole('group',{name:new RegExp('Choose '+role)}).getByRole('button',{name:/^Add /}).nth(index-1).click()
  }
  for(const i of [1,3]){
    await add('wearer');await pick('Wearer',i);await button('Confirm assignment').click()
  }
  await add('fight')
  const participants=main.getByRole('group',{name:/Choose Participants/}).getByRole('checkbox')
  await participants.nth(1).check()
  await expect(main.getByText(/Check the role count/)).toBeVisible()
  await button('Review changes').click()
  await expect(main.getByText(/Cannot save.*cardinality/)).toBeVisible()
  await participants.first().check()
  await expect(facts).toHaveCount(3)
  await expect(participants).toHaveCount(2)
  await capture('group-assignment')
  await button('Confirm assignment').click()
  await page.setViewportSize({width:375,height:812})
  await facts.nth(2).scrollIntoViewIfNeeded()
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.screenshot({path:'.dev/run/m6-review/group.png'})
  await page.setViewportSize({width:1440,height:900})
  await add('sequence')
  const order=main.getByRole('group',{name:/Choose Order/}).getByRole('checkbox')
  await order.first().check()
  await order.nth(1).check()
  await expect(facts).toHaveCount(4)
  await expect(main.getByText('Choose Order · 2 / 2')).toBeVisible()
  await order.nth(1).uncheck()
  await order.nth(1).check()
  await button('Move up').click()
  await button('Confirm assignment').click()
  for(let i=0;i<2;i++){
    await add('directional')
    if(i===0)await capture('direction-empty')
    await pick('Victor',1)
    if(i===0)await capture('direction-partial')
    await pick('Defeated',1)
    await expect(main.getByText(/Opposing roles/)).toBeVisible()
    await button('Remove Defeated 1').click()
    await pick('Defeated',2)
    if(i===0){await button('Swap roles').click();await button('Swap roles').click();await capture('direction-completed')}
    await button('Confirm assignment').click()
  }
  await add('content')
  await button('Confirm assignment').click()
  await button('Guided').click();await main.getByLabel('Profile').selectOption('detailed');await main.getByRole('toolbar',{name:'Guided steps'}).getByRole('button',{name:/Relationships/}).click()
  await capture('relationship-overview')
  await button('Free-form').click();await capture('relationship-freeform')
  await save()
  await page.reload()
  await button('Relationships').click()
  await facts.nth(4).getByRole('button',{name:/Defeated/}).first().click()
  await main.getByRole('link',{name:/Defeated by/}).first().press('Enter')
  await expect(facts.nth(4)).toBeFocused()
  await page.goBack()
  await page.goForward()
  await page.reload()
  await expect(facts.nth(4)).toBeFocused()
  await button('Edit scene').click()
  for(const end of ['1','2']){
    await button('Add range').click()
    await main.getByLabel('End (s)').last().fill(end)
  }
  await main.getByLabel('End (s)').last().fill('4')
  await expect(main.getByText(/Range exceeds/)).toBeVisible()
  await main.getByLabel('End (s)').last().fill('2')
  await main.getByLabel('Start (s)').last().fill('0.5')
  await expect(main.getByText(/Check interval bounds/)).toBeVisible()
  await main.getByLabel('Start (s)').last().fill('1')
  for(const [width,height] of [[1920,1080],[1440,900],[375,812]]){
    await page.setViewportSize({width,height})
    await main.locator('[data-editing=true]').scrollIntoViewIfNeeded()
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:'.dev/run/m6-review/'+width+'.png'})
  }
  await button('Confirm assignment').click()
  await save()
  const deepLink=page.url()
  await page.route('**/lab/**',async route=>{
    const target=new URL(route.request().url())
    if(target.origin!=='http://127.0.0.1:9998') return route.abort()
    target.pathname=target.pathname.slice(4)
    await route.fulfill({response:await route.fetch({url:target.href,maxRedirects:0})})
  })
  await page.goto('/lab'+new URL(deepLink).pathname+new URL(deepLink).hash)
  await expect(facts.nth(4)).toBeFocused()
  await expect(facts.nth(4)).toContainText('0–1 s, 1–2 s')
  await expect(page.getByRole('link',{name:'Classic Stash'})).toHaveJSProperty('href','http://127.0.0.1:9998/lab/')
})


test('A.2 mixed cardinality assignments',async({page,context})=>{
  test.skip(mode!=='m6-mixed')
  const db=process.env.SMX_LAB_DB,id=process.env.SMX_SCENE
  if(!db||!/[\\/]\.dev[\\/]run[\\/]m1-[\w-]+[\\/]database[\\/]stash\.sqlite$/.test(db)||!id)throw Error('Run through m6_probe')
  await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:9998'?r.continue():r.abort())
  const version=await page.request.post('/graphql',{data:{query:queries.Version},maxRedirects:0})
  expect((await version.json()).data.systemStatus.databasePath).toBe(db)
  const main=page.getByRole('main')
  await page.goto('/plugin/smx/assets/index.html#scenes/'+id+'/edit')
  const button=(name:string)=>main.getByRole('button',{name,exact:true})
  await button('Characters (2)').click()
  await button('Add from performer').click();await button('SMX Ada').click()
  await button('Add from performer').click();await button('SMX Bo').click()
  await button('Relationships').click()
  for(const name of ['one-many','many-one','many-many','custom']){
    await button('Add assignment').click()
    await main.getByRole('searchbox',{name:'Find tags or categories'}).fill('Protects')
    await main.getByRole('button',{name:/^Select tag Protects /}).click()
    await main.getByRole('button',{name:new RegExp('^'+name+' ')}).click()
    const fact=main.locator('[data-editing=true]')
    if(name==='one-many'||name==='many-one'){
      await fact.locator('.role-title').filter({hasText:'Leader'}).click()
      await fact.getByRole('group',{name:/Choose Leader/}).getByRole('button',{name:/^Add /}).first().click()
      await fact.locator('.role-title').filter({hasText:'Team'}).click()
      const team=fact.getByRole('group',{name:/Choose Team/}).getByRole('checkbox')
      await team.first().check();await team.nth(1).check()
    }else{
      for(const role of ['Protectors','Protected']){
        await fact.locator('.role-title').filter({hasText:role}).click()
        const members=fact.getByRole('group',{name:new RegExp('Choose '+role)}).getByRole('checkbox')
        const start=role==='Protected'?2:0
        await members.nth(start).check();await members.nth(start+1).check()
      }
      if(name==='many-many'){
        await fact.locator('.members .portrait').first().click()
        await expect(fact.getByText(/together with/).first()).toBeVisible()
        for(const [width,height] of [[1920,1080],[1440,900]]){await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'.dev/run/m12a2-correction/mixed-roles-'+width+'.png'})}
      }
    }
    await button('Confirm assignment').click()
  }
  for(const [width,height] of [[1920,1080],[1440,900],[375,900]]){
    await page.setViewportSize({width,height})
    await main.locator('[data-fact]').last().scrollIntoViewIfNeeded()
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.dev/run/m12a2-mixed-'+width+'.png'})
  }
  await button('Review changes').click();await button('Save changes').click()
  await expect(main.getByText('Scene saved and verified.')).toBeVisible()
  await button('Guided tagging').click()
  await main.getByLabel('Profile').selectOption('detailed')
  await main.getByRole('toolbar',{name:'Guided steps'}).getByRole('button',{name:/Relationships/}).click()
  const capture=async(name:string)=>{
    for(const [width,height] of [[1920,1080],[1440,900]]){
      await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0))
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({path:'.dev/run/m12a2-correction/'+name+'-'+width+'.png'})
    }
  }
  await button('Add assignment').click()
  const search=main.getByRole('searchbox',{name:'Find tags or categories'})
  await search.fill('Glasses')
  await expect(main.getByRole('button',{name:/^Select tag Glasses /})).toHaveCount(0)
  await search.fill('Fighting');await main.getByRole('button',{name:/^Select tag Fighting /}).click()
  await expect(main.getByRole('button',{name:/^content /})).toHaveCount(0)
  await search.fill('Defeat');await main.getByRole('button',{name:/^Select tag Defeat /}).click()
  await capture('guided-relationship-picker')
  await main.getByRole('button',{name:/^directional /}).click()
  const editor=main.locator('[data-editing=true]')
  await capture('guided-direction-empty')
  await editor.getByRole('button',{name:'Add SMX Ada',exact:true}).click()
  await capture('guided-direction-partial')
  await editor.locator('.role-title').filter({hasText:'Defeated'}).click()
  await editor.getByRole('button',{name:'Add SMX Bo',exact:true}).click()
  await expect(editor.getByText(/Defeated by SMX Ada/)).toBeVisible()
  await capture('guided-direction-completed')
  await button('Confirm assignment').click()
  await capture('guided-relationship-overview')
  await button('Free-form').click()
  await expect(main.locator('[data-fact]').filter({hasText:/SMX Bo · Defeated by SMX Ada|Victor — SMX Ada · Defeated — SMX Bo/})).toHaveCount(1)
  await capture('guided-to-freeform')
  await button('Guided').click()
  await expect(main.getByRole('toolbar',{name:'Guided steps'}).getByRole('button',{name:/Relationships/})).toHaveAttribute('aria-current','step')
  await button('Cancel edits').click();await button('Discard edits').click()
})
