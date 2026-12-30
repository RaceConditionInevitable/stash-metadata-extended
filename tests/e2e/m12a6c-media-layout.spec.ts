import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'

const origin = 'http://localhost'
const root = resolve(process.env.SMX_STORYBOOK_DIR ?? '.dev/run/m12a6c-storybook')
const reviewDir = '.dev/run/m12a6c-review'
test.skip(process.env.SMX_MODE !== 'm12a6c-storybook', 'Run against the isolated static Storybook build')

async function story(
  page: Page,
  id: string,
  options: { theme?: 'Dark' | 'Light'; density?: 'compact' | 'comfortable'; width?: number; height?: number } = {},
) {
  const theme = options.theme ?? 'Dark'
  const density = options.density ?? 'compact'
  await page.setViewportSize({ width: options.width ?? 1440, height: options.height ?? 900 })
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

async function ratio(locator: import('@playwright/test').Locator) {
  const box = await locator.boundingBox()
  expect(box).toBeTruthy()
  return box!.width / box!.height
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

async function installInspectionControls(page: Page) {
  await page.evaluate(() => {
    const host = window as Window & {
      __smxInspect?: { hold: (id: string) => void; release: (id: string, mode?: string) => void }
    }
    const real = window.fetch.bind(window)
    const pending = new Map<string, { gate: Promise<string>; resolve: (mode: string) => void }>()
    host.__smxInspect = {
      hold(id) {
        let resolve!: (mode: string) => void
        const gate = new Promise<string>(done => { resolve = done })
        pending.set(String(id), { gate, resolve })
      },
      release(id, mode = 'pass') {
        const item = pending.get(String(id))
        if (!item) throw new Error('No held inspection ' + id)
        item.resolve(mode)
      },
    }
    window.fetch = async (input, init) => {
      try {
        const body = typeof init?.body === 'string' ? JSON.parse(init.body) as { query?: unknown; variables?: { id?: unknown } } : null
        const query = typeof body?.query === 'string' ? body.query : ''
        const id = body?.variables?.id
        if (query.includes('query SceneDetail') && id !== undefined && pending.has(String(id))) {
          const item = pending.get(String(id))!
          const mode = await item.gate
          pending.delete(String(id))
          if (mode === 'fail') return new Response(null, { status: 503 })
          if (mode === 'pass-ignore-abort') {
            const { signal: _signal, ...rest } = init ?? {}
            return real(input, rest)
          }
        }
      } catch { /* Pass through non-GraphQL or malformed requests. */ }
      return real(input, init)
    }
  })
}

async function summaryValues(page: Page) {
  return page.locator('.summary > div').evaluateAll(rows => Object.fromEntries(rows.map(row => [
    row.querySelector('dt')?.textContent,
    row.querySelector('dd')?.textContent,
  ])))
}

test('media geometries, fallback states and compact rows use shared wells', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const cards = [
    ['shared-card--scene-card', 16 / 9],
    ['shared-card--character-card', 2 / 3],
    ['shared-card--unknown-character-card', 2 / 3],
    ['shared-card--tag-card', 1],
    ['shared-card--category-card', 1],
    ['shared-card--song-card', 1],
  ] as const
  for (const [id, expected] of cards) {
    await story(page, id)
    const well = page.locator('.theme .picture').first()
    await expect(well).toBeVisible()
    expect(await well.evaluate(el => el.classList.contains('smx-media-well'))).toBe(true)
    expect(Math.abs((await ratio(well)) - expected)).toBeLessThan(0.03)
  }

  await story(page, 'shared-card--list-row')
  const listWell = page.locator('.theme .picture').first()
  expect(Math.round((await listWell.boundingBox())!.height)).toBe(64)
  expect(Math.abs((await ratio(listWell)) - 16 / 9)).toBeLessThan(0.03)

  await story(page, 'shared-mediagrid--list')
  const listWells = await page.locator('article.list .picture').evaluateAll(nodes =>
    nodes.map(node => {
      const rect = node.getBoundingClientRect()
      return { width: rect.width, height: rect.height }
    }),
  )
  expect(listWells).toHaveLength(4)
  for (const box of listWells) {
    expect(Math.round(box.height)).toBe(64)
    expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.03)
  }

  await story(page, 'shared-card--missing-artwork')
  await expect(page.getByText('No image')).toBeVisible()
  expect(Math.abs((await ratio(page.locator('.theme .picture').first())) - 16 / 9)).toBeLessThan(0.03)

  await story(page, 'shared-card--failed-artwork')
  await expect(page.locator('.theme [data-cover="scene"]')).toBeVisible()
  expect(Math.abs((await ratio(page.locator('.theme .picture').first())) - 16 / 9)).toBeLessThan(0.03)

  await story(page, 'shared-mediagrid--mixed-artwork-states')
  await expect(page.getByText('No image')).toBeVisible()
  await expect(page.locator('.theme article img')).toHaveCount(5)

  await story(page, 'characters-portrait--reference-frame')
  const frameImage = page.locator('.theme article img').first()
  await expect(frameImage).toBeVisible()
  expect(await frameImage.evaluate(el => getComputedStyle(el).objectFit)).toBe('contain')

  await story(page, 'scenes-references--framed-reference')
  const referenceWell = page.locator('.theme .ref-frame').first()
  await expect(referenceWell).toBeVisible()
  expect(Math.abs((await ratio(referenceWell)) - 16 / 9)).toBeLessThan(0.03)
  expect(await referenceWell.locator('img').evaluate(el => getComputedStyle(el).objectFit)).toBe('contain')
})

test('narrow small tiles, selected hitbox and long names avoid overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await story(page, 'shared-mediagrid--square-grid', { theme: 'Light', density: 'compact', width: 375, height: 812 })
  const grid = page.locator('.theme > div').first()
  const columns = await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length)
  expect(columns).toBe(2)
  await noOverflow(page)
  mkdirSync(reviewDir, { recursive: true })
  await page.screenshot({ path: `${reviewDir}/media-square-grid-light-compact-375.png` })

  await story(page, 'shared-mediagrid--long-titles', { theme: 'Dark', density: 'comfortable', width: 375, height: 812 })
  await noOverflow(page)
  expect(await page.locator('article b').evaluateAll(nodes => nodes.every(node => {
    const titleRect = node.getBoundingClientRect()
    const cardRect = node.closest('article')!.getBoundingClientRect()
    return titleRect.left >= cardRect.left - 1 && titleRect.right <= cardRect.right + 1
  }))).toBe(true)

  await story(page, 'shared-mediagrid--selected-cards', { theme: 'Light', density: 'comfortable', width: 375, height: 812 })
  const check = page.locator('.theme article button.check').first()
  await expect(check).toBeVisible()
  const box = await check.boundingBox()
  expect(box!.width).toBeGreaterThanOrEqual(39.5)
  expect(box!.height).toBeGreaterThanOrEqual(39.5)
  await expect(page.locator('.theme article').first()).toHaveClass(/selected/)
  await noOverflow(page)
  await page.screenshot({ path: `${reviewDir}/card-selected-light-comfortable-375.png` })

  await story(page, 'shared-card--long-title', { theme: 'Light', density: 'compact', width: 375, height: 812 })
  await noOverflow(page)
  expect(await page.locator('.theme article b').evaluate(el => {
    const titleRect = el.getBoundingClientRect()
    const cardRect = el.closest('article')!.getBoundingClientRect()
    return titleRect.left >= cardRect.left - 1 && titleRect.right <= cardRect.right + 1
  })).toBe(true)
})

const collections: { id: string; label: string; pager: boolean }[] = [
  { id: 'shell-shell--scenes', label: 'Scenes', pager: true },
  { id: 'shell-shell--songs', label: 'Songs', pager: true },
  { id: 'shell-shell--characters', label: 'Characters', pager: false },
  { id: 'shell-shell--taxonomy', label: 'All Tags', pager: false },
]

for (const collection of collections) {
  test(`${collection.label} collection keeps header, toolbar, content and navigation order without overflow`, async ({ page }) => {
    for (const config of [
      { theme: 'Dark' as const, density: 'compact' as const, width: 1920, height: 1080 },
      { theme: 'Light' as const, density: 'comfortable' as const, width: 1440, height: 900 },
      { theme: 'Light' as const, density: 'compact' as const, width: 375, height: 812 },
    ]) {
      await story(page, collection.id, config)
      await expect(page.getByRole('heading', { name: collection.label, level: 1 })).toBeVisible()
      const toolbar = page.getByRole('group', { name: 'Display and search' })
      await expect(toolbar).toBeVisible()
      await expect(toolbar.getByRole('searchbox')).toBeVisible()
      await expect(toolbar.getByRole('button', { name: /^Filters \(/ })).toBeVisible()
      await expect(toolbar.getByRole('combobox', { name: 'Sort' })).toBeVisible()
      await expect(toolbar.getByRole('button', { name: 'Grid' })).toBeVisible()
      await expect(toolbar.getByRole('button', { name: 'List' })).toBeVisible()
      await expect(toolbar.getByRole('slider', { name: 'Image size' })).toBeVisible()
      await expect(toolbar.getByRole('button', { name: 'Inspector' })).toBeVisible()
      if (collection.pager) await expect(page.locator('.smx-pager')).toBeVisible()
      const ordered = await page.getByRole('main').evaluate(main => {
        const elements = [
          main.querySelector('header.smx-page-head'),
          main.querySelector('.smx-toolbar'),
          main.querySelector('[style*="--target"]'),
          main.querySelector('.smx-pager'),
        ].filter((node): node is Element => !!node)
        return elements.every((node, index) =>
          index === 0 || !!(elements[index - 1].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING),
        )
      })
      expect(ordered).toBe(true)
      await noOverflow(page)
      if (config.width === 375 || (collection.id === 'shell-shell--scenes' && config.density === 'comfortable')) {
        mkdirSync(reviewDir, { recursive: true })
        await page.screenshot({
          path: `${reviewDir}/collection-${collection.id.split('--')[1]}-${config.theme.toLowerCase()}-${config.density}-${config.width}.png`,
        })
      }
      if (collection.id === 'shell-shell--scenes' && config.width === 1440) {
        await toolbar.getByRole('slider', { name: 'Image size' }).fill('220')
        await expect(page.locator('[style*="--target: 220px"]')).toBeVisible()
        await toolbar.getByRole('button', { name: 'List' }).click()
        await expect(page.locator('main article.list').first()).toBeVisible()
        await expect(toolbar.getByRole('slider', { name: 'Image size' })).toBeDisabled()
        await toolbar.getByRole('button', { name: 'Grid' }).click()
      }
    }
  })
}

test('global character detail keeps its header across shared tabs with populated fixtures', async ({ page }) => {
  for (const config of [
    { theme: 'Dark' as const, density: 'compact' as const, width: 1440, height: 900 },
    { theme: 'Light' as const, density: 'comfortable' as const, width: 1440, height: 900 },
    { theme: 'Light' as const, density: 'compact' as const, width: 375, height: 812 },
  ]) {
    await story(page, 'characters-globaldetail--profile', config)
    await expect(page.getByRole('heading', { name: 'Rin', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit global character' })).toBeVisible()
    const tablist = page.getByRole('tablist', { name: 'Global character sections' })
    const tabs = tablist.getByRole('tab')
    await expect(tabs).toHaveCount(5)
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'Library summary', level: 2 })).toBeVisible()
    await noOverflow(page)

    await tabs.nth(0).focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(1)).toBeFocused()
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'Scenes', level: 2 })).toBeVisible()
    await expect(page.locator('.scene-entry article')).toHaveCount(1)
    await expect(page.locator('.scene-entry article [data-cover="scene"]')).toHaveCount(1)
    await expect(page.getByRole('link', { name: 'Open occurrence' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Normal' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Transformation' })).toBeVisible()
    const opener = page.getByRole('button', { name: 'Inspect contextual assignments' })
    await opener.click()
    const inspectionHeading = page.getByRole('heading', { name: 'Contextual assignments · Scene #1' })
    await expect(inspectionHeading).toBeVisible()
    await expect(inspectionHeading).toBeFocused()
    await noOverflow(page)
    await page.getByRole('button', { name: 'Close contextual assignments' }).click()
    await expect(inspectionHeading).toHaveCount(0)
    await expect(opener).toBeFocused()
    await noOverflow(page)

    await tabs.nth(1).focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(2)).toBeFocused()
    await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'Appearances', level: 2 })).toBeVisible()
    const normal = page.getByRole('link', { name: 'Normal', exact: true })
    const transformation = page.getByRole('link', { name: 'Transformation', exact: true })
    await expect(normal).toBeVisible()
    await expect(normal).toHaveAttribute('href', '#characters/1/char-a/appearances/app-a1')
    await expect(transformation).toHaveAttribute('href', '#characters/1/char-a/appearances/app-a2')
    await expect(page.getByRole('button', { name: 'Normal', exact: true })).toHaveCount(0)
    await expect(page.getByText('Scene #1 · Night Signal')).toHaveCount(2)
    await expect(page.getByRole('heading', { name: 'Rin', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit global character' })).toBeVisible()
    await noOverflow(page)
    mkdirSync(reviewDir, { recursive: true })
    await page.screenshot({
      path: `${reviewDir}/global-detail-appearances-${config.theme.toLowerCase()}-${config.density}-${config.width}.png`,
    })

    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('Cross-scene relationship browsing is not implemented in this milestone.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Rin', level: 1 })).toBeVisible()

    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(4)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'General performer tags', level: 3 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Contextual tags', level: 3 })).toBeVisible()
    await expect(page.getByText(/remain scene-local and are not merged/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit global character' })).toBeVisible()
    await noOverflow(page)
  }

  await story(page, 'characters-globaldetail--native-only-associations', { width: 1440, height: 900 })
  await expect(page.getByRole('heading', { name: 'Akira', level: 1 })).toBeVisible()
  await page.getByRole('tab', { name: 'Scenes', exact: true }).click()
  await expect(page.getByText(/Native association · no recorded occurrence/)).toBeVisible()
  await expect(page.locator('.scene-entry article')).toHaveCount(2)
  await expect(page.locator('.scene-entry article [data-cover="scene"]')).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Open occurrence' })).toBeVisible()
  await noOverflow(page)
})

test('contextual inspection follows the latest selection and isolates pending cancellation failures', async ({ page }) => {
  await story(page, 'characters-globaldetail--association-inspections', { width: 1440, height: 900 })
  await expect(page.getByRole('heading', { name: 'Akira', level: 1 })).toBeVisible()
  await page.getByRole('tab', { name: 'Scenes', exact: true }).click()
  await expect(page.getByText(/Native association · no recorded occurrence/)).toBeVisible()
  await installInspectionControls(page)
  const golden = page.locator('.scene-entry').filter({ hasText: 'Golden hour' })
  const night = page.locator('.scene-entry').filter({ hasText: 'Night Signal' })
  const goldenOpener = golden.getByRole('button', { name: 'Inspect contextual assignments' })
  const nightOpener = night.getByRole('button', { name: 'Inspect contextual assignments' })
  const scene2Heading = page.getByRole('heading', { name: 'Contextual assignments · Scene #2' })
  const scene1Heading = page.getByRole('heading', { name: 'Contextual assignments · Scene #1' })

  // Delay A (Golden hour), open B (Night Signal), then release stale A as a failure.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await expect(scene2Heading).toBeVisible()
  await expect(page.getByText('Reading contextual assignments…')).toBeVisible()
  await nightOpener.click()
  await expect(scene1Heading).toBeVisible()
  await expect(scene1Heading).toBeFocused()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'fail'))
  await page.waitForTimeout(100)
  await expect(scene1Heading).toBeVisible()
  await expect(scene2Heading).toHaveCount(0)
  await expect(page.getByText('SceneDetail HTTP 503')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)

  // Stale success from A must not replace B either.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await expect(scene2Heading).toBeVisible()
  await nightOpener.click()
  await expect(scene1Heading).toBeVisible()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'pass-ignore-abort'))
  await page.waitForTimeout(100)
  await expect(scene1Heading).toBeVisible()
  await expect(scene2Heading).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)

  // A current response does not steal focus after the user moved elsewhere.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await expect(page.getByText('Reading contextual assignments…')).toBeVisible()
  const overviewTab = page.getByRole('tab', { name: 'Overview', exact: true })
  const editLink = page.getByRole('link', { name: 'Edit global character' })
  await editLink.focus()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'pass-ignore-abort'))
  await expect(scene2Heading).toBeVisible()
  await expect(editLink).toBeFocused()
  await expect(page.getByRole('button', { name: 'Close contextual assignments' })).toBeVisible()

  // Closing while pending invalidates the request and restores the opener.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await expect(page.getByText('Reading contextual assignments…')).toBeVisible()
  await page.getByRole('button', { name: 'Close contextual assignments' }).click()
  await expect(page.getByRole('heading', { name: /Contextual assignments/ })).toHaveCount(0)
  await expect(goldenOpener).toBeFocused()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'fail'))
  await page.waitForTimeout(100)
  await expect(page.getByRole('heading', { name: /Contextual assignments/ })).toHaveCount(0)
  await expect(page.getByText('SceneDetail HTTP 503')).toHaveCount(0)

  // Leaving Scenes while pending cancels without refocusing the opener or leaking failures.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await expect(page.getByText('Reading contextual assignments…')).toBeVisible()
  await overviewTab.click()
  await expect(page.getByRole('heading', { name: 'Library summary', level: 2 })).toBeVisible()
  await expect(overviewTab).toBeFocused()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'fail'))
  await page.waitForTimeout(100)
  await expect(page.getByRole('heading', { name: 'Library summary', level: 2 })).toBeVisible()
  await expect(overviewTab).toBeFocused()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('tab', { name: 'Scenes', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Contextual assignments/ })).toHaveCount(0)

  // A current inspection failure stays in its region and leaves library summaries untouched.
  await page.evaluate(() => (window as Window & { __smxInspect?: { hold: (id: string) => void } }).__smxInspect!.hold('2'))
  await goldenOpener.click()
  await page.evaluate(() => (window as Window & { __smxInspect?: { release: (id: string, mode?: string) => void } }).__smxInspect!.release('2', 'fail'))
  await expect(page.getByText('SceneDetail HTTP 503')).toBeVisible()
  await expect(scene2Heading).toBeVisible()
  await expect(page.locator('.smx-notice[data-kind="partial"]')).toHaveCount(0)
  await overviewTab.click()
  await expect(page.getByRole('heading', { name: 'Library summary', level: 2 })).toBeVisible()
  expect(await summaryValues(page)).toMatchObject({'Native scenes': '2', 'Recorded occurrences': '1', 'Recorded appearances': '1'})
  await expect(page.getByText('Unavailable')).toHaveCount(0)
  await page.getByRole('tab', { name: 'Appearances', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Appearances', level: 2 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Default', exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('closing inspection returns visible keyboard focus on a multi-row scene grid', async ({ page }) => {
  await story(page, 'characters-globaldetail--scrollable-scene-associations', { width: 375, height: 500 })
  await page.getByRole('tab', { name: 'Scenes', exact: true }).click()
  const openers = page.getByRole('button', { name: 'Inspect contextual assignments' })
  await expect(openers).toHaveCount(3)

  const opener = openers.first()
  await opener.focus()
  await page.keyboard.press('Enter')
  const heading = page.getByRole('heading', { name: /Contextual assignments · Scene/ })
  await expect(heading).toBeFocused()

  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Close contextual assignments' })).toBeFocused()
  await expect(opener).not.toBeInViewport()
  await page.keyboard.press('Enter')

  await expect(heading).toHaveCount(0)
  await expect(opener).toBeFocused()
  await expect(opener).toBeInViewport({ ratio: 1 })
})

test('profile review locks tabs by mouse and keyboard, back restores the draft, and save failure and success update the lock', async ({ page }) => {
  await story(page, 'characters-globaldetail--edit-mode', { width: 1440, height: 900 })
  await expect(page.getByRole('heading', { name: 'Rin', level: 1 })).toBeVisible()
  const name = page.getByLabel('Global name')
  await name.fill('Rin Edited')
  const reviewButton = page.getByRole('button', { name: 'Review global changes' })
  await reviewButton.click()
  const reviewHeading = page.getByRole('heading', { name: 'Review global character changes' })
  await expect(reviewHeading).toBeFocused()
  await expect(page.getByText(/Profile review is active/)).toBeVisible()
  const tabs = page.getByRole('tablist', { name: 'Global character sections' }).getByRole('tab')
  await expect(tabs).toHaveCount(5)
  await expect(tabs.nth(0)).toBeEnabled()
  for (const tab of (await tabs.all()).slice(1)) await expect(tab).toBeDisabled()
  await tabs.nth(1).click({ force: true })
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(reviewHeading).toBeVisible()
  await tabs.nth(0).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(0)).toBeFocused()
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(reviewHeading).toBeVisible()
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await expect(reviewHeading).toHaveCount(0)
  await expect(name).toHaveValue('Rin Edited')
  await expect(reviewButton).toBeFocused()
  for (const tab of await tabs.all()) await expect(tab).toBeEnabled()

  await reviewButton.click()
  await expect(reviewHeading).toBeVisible()
  await page.evaluate(() => {
    const host = window as Window & { __smxRealFetch?: typeof fetch }
    const real = window.fetch.bind(window)
    host.__smxRealFetch = real
    window.fetch = async (input, init) => {
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) as { query?: unknown } : null
      if (typeof body?.query === 'string' && body.query.includes('mutation PerformerWrite'))
        return new Response(null, { status: 503 })
      return real(input, init)
    }
  })
  const save = page.getByRole('button', { name: 'Save global character' })
  await save.click()
  await expect(page.getByRole('alert')).toContainText('could not be verified')
  await expect(reviewHeading).toBeVisible()
  for (const tab of (await tabs.all()).slice(1)) await expect(tab).toBeDisabled()
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await expect(name).toHaveValue('Rin Edited')
  await expect(reviewButton).toBeFocused()
  for (const tab of await tabs.all()) await expect(tab).toBeEnabled()

  await page.evaluate(() => {
    const host = window as Window & { __smxRealFetch?: typeof fetch }
    if (host.__smxRealFetch) window.fetch = host.__smxRealFetch
  })
  await reviewButton.click()
  await expect(reviewHeading).toBeVisible()
  await save.click()
  await expect(page.getByText('Global character saved and verified.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Rin Edited', level: 1 })).toBeVisible()
  await expect(reviewHeading).toHaveCount(0)
  for (const tab of await tabs.all()) await expect(tab).toBeEnabled()
  await expect(page.getByLabel('Global name')).toHaveValue('Rin Edited')
})

test('inspector docks and overlays at established thresholds and restores focus', async ({ page }) => {
  await story(page, 'shell-shell--scenes', { width: 1920, height: 1080 })
  const card = page.getByRole('main').locator('article button.item').first()
  await page.getByLabel('Inspect on click').check()
  await card.focus()
  await card.click()
  const panel = page.getByRole('complementary', { name: 'Inspector' })
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-layout', 'docked')
  await expect(panel).toBeFocused()
  expect(await card.evaluate(el => !!el.closest('[inert]'))).toBe(false)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(card).toBeFocused()

  await page.setViewportSize({ width: 1440, height: 900 })
  await card.click()
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-layout', 'overlay')
  expect(await card.evaluate(el => !!el.closest('[inert]'))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(card).toBeFocused()

  await page.setViewportSize({ width: 1920, height: 1080 })
  await card.click()
  await expect(panel).toHaveAttribute('data-layout', 'docked')
  await panel.getByRole('button', { name: 'Overlay' }).click()
  await expect(panel).toHaveAttribute('data-layout', 'overlay')
  await panel.getByRole('button', { name: 'Dock' }).click()
  await expect(panel).toHaveAttribute('data-layout', 'docked')
  await page.keyboard.press('Escape')
  await expect(card).toBeFocused()
})

test('workspace overlay keyboard, draft retention and collection selection versus detail', async ({ page }) => {
  await story(page, 'shared-workspace--base-content', { width: 1440, height: 900 })
  const trigger = page.getByRole('button', { name: 'Open inspector' })
  await trigger.focus()
  await trigger.click()
  const panel = page.getByRole('complementary', { name: 'Inspector' })
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-layout', 'overlay')
  await expect(panel).toBeFocused()
  expect(await trigger.evaluate(el => !!el.closest('[inert]'))).toBe(true)
  const note = panel.getByLabel('Draft note')
  await note.fill('Keep this')
  await panel.getByRole('link', { name: 'Custom tabbable link' }).focus()
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('button', { name: 'Open details' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('button', { name: 'Close workspace' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(panel.getByRole('button', { name: 'Open details' })).toBeFocused()
  await note.focus()
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('link', { name: 'Custom tabbable link' })).toBeFocused()
  await panel.getByRole('button', { name: 'Show filters →' }).click()
  const filtersPanel = page.getByRole('complementary', { name: 'Filters' })
  await expect(filtersPanel).toBeVisible()
  await expect(filtersPanel.getByLabel('Draft note')).toHaveValue('Keep this')
  await filtersPanel.getByRole('button', { name: 'Show inspector →' }).click()
  await expect(panel).toBeVisible()
  await expect(panel.getByLabel('Draft note')).toHaveValue('Keep this')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(trigger).toBeFocused()

  await story(page, 'shell-shell--songs', { width: 1440, height: 900 })
  await expect(page.getByRole('heading', { name: 'Songs', level: 1 })).toBeVisible()
  const before = page.url()
  const select = page.getByRole('main').getByRole('button', { name: /^Select / }).first()
  await select.click()
  const inspector = page.getByRole('complementary', { name: 'Inspector' })
  await expect(inspector).toBeVisible()
  expect(page.url()).toBe(before)
  await inspector.getByRole('button', { name: 'Open details' }).click()
  await expect(page).toHaveURL(/#songs\//)
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Songs', level: 1 })).toBeVisible()
  await expect(page.getByRole('main').locator('article button.check[aria-pressed="true"]')).toBeVisible()
})
