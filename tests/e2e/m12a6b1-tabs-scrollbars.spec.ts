import { expect, test } from '@playwright/test'
import { resolve, sep } from 'node:path'

const origin = 'http://localhost'
const root = resolve(process.env.SMX_STORYBOOK_DIR ?? '.dev/run/m12a6b1-storybook')
test.skip(process.env.SMX_MODE !== 'm12a6b1-tabs-storybook', 'Run against the isolated static Storybook build')
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('long signature tabs stay readable with visible space-consuming scrollbars at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    const file = resolve(root, '.' + url.pathname)
    if (url.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    await route.fulfill({ path: file }).catch(() => route.fulfill({ status: 404 }))
  })
  await page.goto(`${origin}/iframe.html?id=taxonomy-signaturetabs--long-labels&viewMode=story&embed=true&globals=theme:Dark;density:compact`)
  await expect(page.locator('.theme[data-theme=dark]').last()).toBeVisible()
  await page.waitForTimeout(250)
  const list = page.getByRole('tablist', { name: 'Assignment signatures' })
  const tabs = list.getByRole('tab')
  const firstLabel = 'Primary participants appearing across the entire section of the recording'
  await expect(tabs).toHaveCount(2)
  await expect(tabs.nth(0)).toHaveAccessibleName(firstLabel)

  const geometry = await list.evaluate(node => {
    const el = node as HTMLElement
    const style = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      scrollbar: el.offsetHeight - el.clientHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth),
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollTop: rect.top,
      viewportBottom: rect.top + el.clientTop + el.clientHeight,
    }
  })
  expect(geometry.scrollWidth).toBeGreaterThan(geometry.clientWidth)
  expect(geometry.scrollbar).toBeGreaterThan(8)

  const first = await tabs.nth(0).evaluate(node => {
    const el = node as HTMLElement
    return {
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      top: el.getBoundingClientRect().top,
      bottom: el.getBoundingClientRect().bottom,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    }
  })
  expect(first.width).toBeLessThanOrEqual(geometry.clientWidth + 1)
  expect(first.scrollWidth).toBeLessThanOrEqual(first.clientWidth + 1)
  expect(first.height).toBeGreaterThanOrEqual(40)
  expect(first.top).toBeGreaterThanOrEqual(geometry.scrollTop - 1)
  expect(first.bottom).toBeLessThanOrEqual(geometry.viewportBottom + 1)

  await tabs.nth(0).focus()
  let box = await tabs.nth(0).boundingBox()
  let view = await list.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(view!.x - 1)
  expect(box!.x + box!.width).toBeLessThanOrEqual(view!.x + view!.width + 1)
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(1)).toBeFocused()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  expect(await list.evaluate(node => (node as HTMLElement).scrollLeft)).toBeGreaterThan(0)
  box = await tabs.nth(1).boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(view!.x - 1)
  expect(box!.x + box!.width).toBeLessThanOrEqual(view!.x + view!.width + 1)
  await page.keyboard.press('ArrowLeft')
  await expect(tabs.nth(0)).toBeFocused()
  box = await tabs.nth(0).boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(view!.x - 1)
  expect(box!.x + box!.width).toBeLessThanOrEqual(view!.x + view!.width + 1)
  expect(await tabs.nth(0).evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: '.dev/run/m12a6b1-review/signature-tabs-scrollbars-375.png' })
})
