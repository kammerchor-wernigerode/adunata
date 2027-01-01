/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'

test.use({ locale: 'en-US' })

const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const values: Record<string, string> = {
  'ensemble.name': 'Vocal Ensemble Lindenhall',
  'contact.mail': 'orga@example.org',
  'legal.privacy-url': `https://example.org/${'privacy'.repeat(25)}`,
  'localization.default-language': 'en',
  'localization.time-zone': 'Europe/Berlin',
  'retention.comment-days': '30',
  'retention.response-days': '365',
  'http.public-url': 'https://adunata.example.org',
}
const open = new Set(['legal.imprint-url', 'retention.response-days'])
const settings = [...Object.keys(values), 'legal.imprint-url'].map((key) => ({ key, value: values[key], source: open.has(key) ? 'default' : 'operator' }))

async function openPage(page: Page, path: string): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/settings', (route) => route.fulfill({ json: { settings, mailPasswordSet: true } }))
  await page.goto(path)
  await expect(page.getByRole('main').locator('dl, form').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const lockOf = (page: Page, name: string) => page.getByRole('button', { name: `${name}. The operator set this value.` })
const tooltip = (page: Page) => page.locator('[data-slot=tooltip-content]')

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('The element is not visible')
  return { ...box, right: box.x + box.width, bottom: box.y + box.height }
}

function overlap(first: Awaited<ReturnType<typeof boxOf>>, second: typeof first): boolean {
  return first.x < second.right && second.x < first.right && first.y < second.bottom && second.y < first.bottom
}

test('explanation of a lock below the edge of the window stays open after the scrolling, and Escape keeps the focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await openPage(page, '/settings')
  const lock = lockOf(page, 'Delete comments')
  expect((await boxOf(lock)).y).toBeGreaterThan(400)
  await lockOf(page, 'Time zone').focus()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(lock).toBeFocused()
  await expect(lock).toBeInViewport()
  await expect(tooltip(page)).toHaveText(/^The operator set this value\./)
  await expect(page.getByRole('main').locator('[data-slot=tooltip-content]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tooltip(page)).toHaveCount(0)
  await expect(lock).toBeFocused()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a second tap keeps the explanation open and a tap beside it closes it', async ({ page }) => {
    await openPage(page, '/settings/contact')
    const lock = lockOf(page, 'Contact mail address')
    await lock.tap()
    await expect(tooltip(page)).toBeVisible()
    await lock.tap()
    await expect(tooltip(page)).toBeVisible()
    await page.getByRole('heading', { level: 1 }).tap()
    await expect(tooltip(page)).toHaveCount(0)
  })
})

test('explanation of a lock at the lower edge of the window opens upwards right above its lock, also after scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await openPage(page, '/settings')
  const lock = lockOf(page, 'Address of the privacy notice')
  const value = page.getByText(values['legal.privacy-url']!)
  await lock.focus()
  const scrollValueTo = (bottom: number) => value.evaluate((element, to) => window.scrollBy(0, element.getBoundingClientRect().bottom - to), bottom)
  await scrollValueTo(500)
  await expect(tooltip(page)).toHaveAttribute('data-side', 'bottom')
  expect((await boxOf(tooltip(page))).y).toBeGreaterThanOrEqual((await boxOf(value)).bottom)
  await scrollValueTo(690)
  await expect(tooltip(page)).toHaveAttribute('data-side', 'top')
  const icon = await boxOf(lock.locator('svg'))
  await expect.poll(async () => Math.abs(icon.y - (await boxOf(tooltip(page))).bottom)).toBeLessThan(12)
})

for (const [width, fontSize] of [
  [320, '100%'],
  [390, '200%'],
  [1280, '100%'],
] as const) {
  test(`explanation fits ${width} px with text at ${fontSize} and covers neither the value nor "Edit"`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1400 })
    await openPage(page, '/settings')
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, fontSize)
    const lock = lockOf(page, 'Address of the privacy notice')
    await lock.focus()
    await lock.hover()
    await expect(tooltip(page)).toBeVisible()
    const box = await boxOf(tooltip(page))
    expect(box.x).toBeGreaterThanOrEqual(16)
    expect(box.right).toBeLessThanOrEqual(width - 16)
    expect(overlap(box, await boxOf(page.getByText(values['legal.privacy-url']!)))).toBe(false)
    expect(overlap(box, await boxOf(page.getByRole('link', { name: 'Edit Legal' })))).toBe(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}
