import { expect, test, type Page } from '@playwright/test'
import { resolve, sep } from 'node:path'

// Serve the prebuilt test-only stories through Playwright; no external server.
const origin = 'http://storybook.invalid'
const root = resolve(process.env.SMX_STORYBOOK_DIR ?? '.dev/run/m12a6a-storybook-simplification')
test.skip(process.env.SMX_MODE !== 'm12a6a-storybook', 'Run against the isolated static Storybook build')

async function story(page: Page, id: string, light = false) {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    const file = resolve(root, '.' + url.pathname)
    if (url.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    await route.fulfill({ path: file }).catch(() => route.fulfill({ status: 404 }))
  })
  await page.goto(`${origin}/iframe.html?id=${id}&viewMode=story&embed=true&globals=theme:${light ? 'Light' : 'Dark'};density:${light ? 'comfortable' : 'compact'}`)
  await expect(page.locator(`.theme[data-theme=${light ? 'light' : 'dark'}]`).first()).toBeVisible()
}

for (const stage of ['initial loading', 'pagination']) {
  test(`SearchChoice closes on deliberate departure during ${stage}`, async ({ page }) => {
    await story(page, 'shared-searchchoice--remote-focus-departure')
    const input = page.getByRole('combobox', { name: 'Tag' })
    const exit = page.getByRole('button', { name: 'After picker' })
    await input.click()
    if (stage === 'pagination') {
      await expect(page.getByRole('option', { name: 'Remote result 1.1' })).toBeVisible()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Next page' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: 'Previous page' })).toBeFocused()
    }
    await expect(page.getByRole('status')).toHaveText('Loading…')
    // Let the 180 ms debounce publish the request before leaving.
    await page.waitForTimeout(230)
    await page.keyboard.press('Tab')
    await expect(exit).toBeFocused()
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    // Let the deliberately abort-insensitive loader settle.
    await page.waitForTimeout(600)
    await expect(exit).toBeFocused()
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('option')).toHaveCount(0)
  })
}

test('trusted Escape dismisses only the popup, then cancels the real dialog', async ({ page }) => {
  await story(page, 'shared-searchchoice--nested-confirm-dialog')
  const opener = page.getByRole('button', { name: 'Open dialog' })
  await opener.click()
  const dialog = page.getByRole('dialog')
  const input = dialog.getByRole('combobox', { name: 'Song' })
  await input.click()
  await expect(dialog.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('listbox')).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await expect(input).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('a valid performer URL is requested and falls back when the image fails', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await story(page, 'shared-searchchoice--rich-portrait-fallback', true)
  const failed = page.waitForResponse(response => new URL(response.url()).pathname === '/performer/2/image')
  await page.getByRole('combobox', { name: 'Performer' }).click()
  expect((await failed).status()).toBe(404)
  const option = page.getByRole('option', { name: 'Bo Performer #2' })
  await expect(option.locator('img[title*="Generated cover"]')).toBeVisible()
  await expect(option).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: '.dev/run/m12a6a-simplification/failed-portrait-light-375.png' })
})
