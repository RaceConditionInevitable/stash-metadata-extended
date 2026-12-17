import {test, expect} from '@playwright/test'
const path = '/plugin/smx/assets/index.html'
const mode = process.env.SMX_MODE

test.beforeEach(async ({context}) => {
  if (!mode) throw Error('Run via smx-dev test')
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === 'http://127.0.0.1:9998'
      ? route.continue() : route.abort())
})

test('Stash loader and shell', async ({page}) => {
  const close = page.getByRole('dialog').getByRole('button',{name:'Close',exact:true})
  await page.addLocatorHandler(close, async () => { await close.click() })
  const entry = page.locator('#smx-entry')
  const heading = page.getByRole('heading', {name:'Dashboard',exact:true})
  if (mode === 'auth') {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login/)
    await page.locator('input[type=text]').first().fill('smx-test')
    await page.locator('input[type=password]').fill(process.env.SMX_TEST_SECRET!)
    await page.locator('input[type=password]').press('Enter')
    await page.waitForURL(url => !url.pathname.includes('login'))
    await page.goto(path)
    await expect(heading).toBeVisible()
    return
  }
  await page.goto('/')
  await expect(page.locator('.navbar-brand').first()).toBeVisible()
  if (mode === 'disabled') {
    await expect(entry).toHaveCount(0)
    const disabled = await page.goto(path)
    expect(disabled?.status()).toBe(400)
    await expect(heading).toHaveCount(0)
    return
  }
  await expect(entry).toHaveCount(1)
  const classicStyle = () => page.locator('.navbar-brand').first().evaluate(el => {
    const css = getComputedStyle(el)
    return [css.fontFamily, css.color, css.fontSize]
  })
  const before = await classicStyle()
  await entry.click()
  await expect(page).toHaveURL(path)
  await expect(heading).toBeVisible()
  const nav = page.getByRole('navigation', {name:'SMX'})
  await expect(nav.getByRole('link')).toHaveCount(10)
  const original = await nav.elementHandle()
  const routes = [
    ['scenes', 'Scenes'], ['characters', 'Characters'],
    ['unknown-characters', 'Unknown Characters'], ['categories', 'Categories'],
    ['all-tags', 'All Tags'], ['songs', 'Songs'], ['guided-tagger', 'Guided Tagger'],
    ['rules-profiles', 'Rules & Profiles'], ['saved-filters', 'Saved Filters'],
    ['dashboard', 'Dashboard']
  ]
  for (const [slug, title] of routes) {
    const link = nav.getByRole('link', {name:title, exact:true})
    if (slug === 'scenes') await link.press('Enter')
    else await link.click()
    await expect(page).toHaveURL(path + '#' + slug)
    await expect(page.locator('h1')).toHaveText(title)
    await expect(nav.locator('[aria-current=page]')).toHaveText(title)
    await expect(page.getByRole('heading', {name:'Not yet available', exact:true})).toHaveCount(slug === 'dashboard' ? 0 : 1)
    expect(await original.evaluate(el => el.isConnected)).toBe(true)
  }
  await page.goBack()
  await expect(page.locator('h1')).toHaveText('Saved Filters')
  await page.goForward()
  await expect(heading).toBeVisible()
  await page.goBack()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Saved Filters')
  await expect(nav).toHaveCSS('display', 'block')
  await expect(page.locator('link[rel=stylesheet]')).toHaveAttribute('href', /^\.\/assets\/index-.*\.css$/)
  await page.getByRole('link',{name:'Classic Stash',exact:true}).click()
  await expect(page).toHaveURL('/')
  await expect(entry).toHaveCount(1)
  await expect(page.locator('#smx, link[href*="/plugin/smx/assets/"]')).toHaveCount(0)
  expect(await classicStyle()).toEqual(before)
  await entry.click()
  await expect(heading).toBeVisible()
  await expect(nav).toHaveCount(1)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
  await expect(nav).toHaveCount(1)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await expect(nav).toHaveCount(0)
})
test('prefixed plugin assets on a simulated subpath', async ({page}) => {
  test.skip(mode !== 'normal')
  await page.route('**/lab/**',async route => {
    const url = new URL(route.request().url())
    url.pathname = url.pathname.slice(4)
    await route.fulfill({response: await route.fetch({url:url.href,maxRedirects:0})})
  })
  await page.setViewportSize({width:375,height:812})
  await page.goto('/lab'+path+'#unknown-characters')
  await expect(page.locator('h1')).toHaveText('Unknown Characters')
  await expect(page.locator('nav')).toHaveCSS('display','grid')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(page.getByRole('link',{name:/Classic Stash/})).toHaveJSProperty('href','http://127.0.0.1:9998/lab/')
})
