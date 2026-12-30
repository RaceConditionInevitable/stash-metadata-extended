import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'

const origin = 'http://storybook.invalid'
const root = resolve(process.env.SMX_STORYBOOK_DIR ?? '.dev/run/m12a6b-storybook')
const reviewDir = '.dev/run/m12a6b-review'
test.skip(process.env.SMX_MODE !== 'm12a6b-storybook', 'Run against the isolated static Storybook build')

async function story(page: Page, id: string, options: { theme?: 'Dark' | 'Light'; density?: 'compact' | 'comfortable' } = {}) {
  const theme = options.theme ?? 'Dark'
  const density = options.density ?? 'compact'
  await page.unroute('**/*')
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    const file = resolve(root, '.' + url.pathname)
    if (url.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    await route.fulfill({ path: file }).catch(() => route.fulfill({ status: 404 }))
  })
  await page.goto(`${origin}/iframe.html?id=${id}&viewMode=story&embed=true&globals=theme:${theme};density:${density}`)
  await expect(page.locator(`.theme[data-theme=${theme.toLowerCase()}]`).last()).toBeVisible()
}

const variants = [
  { id: 'shared-theme--graphite-compact', theme: 'Dark' as const, density: 'compact' as const, expected: 32 },
  { id: 'shared-theme--graphite-comfortable', theme: 'Dark' as const, density: 'comfortable' as const, expected: 36 },
  { id: 'shared-theme--light-compact', theme: 'Light' as const, density: 'compact' as const, expected: 32 },
  { id: 'shared-theme--light-comfortable', theme: 'Light' as const, density: 'comfortable' as const, expected: 36 },
]

for (const variant of variants) {
  test(`${variant.theme} ${variant.density} foundations measure and expose states`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await story(page, variant.id, { theme: variant.theme, density: variant.density })
    const theme = page.locator('.theme').last()
    expect(await theme.getAttribute('data-theme')).toBe(variant.theme.toLowerCase())
    expect(await theme.getAttribute('data-density')).toBe(variant.density)
    expect(await theme.evaluate(el => getComputedStyle(el).getPropertyValue('--control').trim())).toBe(`${variant.expected}px`)
    for (const name of ['Primary action', 'Secondary action', 'Delete record', 'Compact action', 'Focus target']) {
      const height = await page.getByRole('button', { name, exact: true }).evaluate(el => el.getBoundingClientRect().height)
      expect(Math.round(height)).toBe(variant.expected)
    }

    const heading = page.getByRole('heading', { name: 'Shared foundations', level: 1 })
    await heading.focus()
    expect(await heading.evaluate(el => getComputedStyle(el).textDecorationLine)).toContain('underline')
    expect(await heading.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('none')

    const focus = page.getByRole('button', { name: 'Focus target', exact: true })
    await focus.focus()
    expect(await focus.evaluate(el => getComputedStyle(el).outlineWidth)).toBe('2px')
    expect(await focus.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid')

    const hover = page.getByRole('button', { name: 'Hover target', exact: true })
    const before = await hover.evaluate(el => getComputedStyle(el).borderColor)
    await hover.hover()
    const after = await hover.evaluate(el => getComputedStyle(el).borderColor)
    expect(after).not.toBe(before)

    expect(await page.getByRole('option', { name: /Selected option/ }).locator('.smx-option-check').evaluate(el => getComputedStyle(el).visibility)).toBe('visible')
    expect(await page.getByRole('option', { name: 'Highlighted option' }).locator('.smx-option-check').count()).toBe(0)
    expect(await page.getByRole('button', { name: 'Pressed toggle' }).getAttribute('aria-pressed')).toBe('true')
    expect(await page.getByRole('link', { name: 'Current route' }).getAttribute('aria-current')).toBe('page')
    expect(await page.getByRole('option', { name: 'Disabled option' }).evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(1)

    mkdirSync(reviewDir, { recursive: true })
    await page.screenshot({ path: `${reviewDir}/theme-${variant.theme.toLowerCase()}-${variant.density}-1440.png` })
  })
}

test('narrow and comfortable use the 40px touch target minimum', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const [id, theme, density] of [
    ['shared-theme--light-compact', 'Light', 'compact'],
    ['shared-theme--graphite-comfortable', 'Dark', 'comfortable'],
  ] as const) {
    await story(page, id, { theme, density })
    const themeRoot = page.locator('.theme').last()
    expect(await themeRoot.evaluate(el => getComputedStyle(el).getPropertyValue('--control').trim())).toBe('40px')
    for (const name of ['Primary action', 'Compact action', 'Focus target']) {
      const height = await page.getByRole('button', { name, exact: true }).evaluate(el => el.getBoundingClientRect().height)
      expect(Math.round(height)).toBe(40)
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    expect(overflow).toBe(false)
    await page.screenshot({ path: `${reviewDir}/theme-${theme.toLowerCase()}-${density}-375.png` })
  }
})

for (const surface of [
  { id: 'settings-settings--default', heading: 'Settings' },
  { id: 'rules-profiledetail--quick', heading: 'Quick' },
  { id: 'characters-globaldetail--profile', heading: 'Rin' },
]) {
  test(`${surface.heading} production surface renders in both themes and viewports`, async ({ page }) => {
    for (const theme of ['Dark', 'Light'] as const) {
      for (const [width, height] of [[1440, 900], [375, 812]] as const) {
        await page.setViewportSize({ width, height })
        await story(page, surface.id, { theme, density: 'compact' })
        await expect(page.getByRole('heading', { name: surface.heading })).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
        mkdirSync(reviewDir, { recursive: true })
        await page.screenshot({ path: `${reviewDir}/${surface.id.replace('--', '-')}-${theme.toLowerCase()}-${width}.png` })
      }
    }
  })
}
