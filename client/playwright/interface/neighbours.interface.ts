/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { boxOf, gathering, open, serve } from './organizer-area.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const listed = (id: number, title: string, day: string) => ({ gathering: { ...gathering, id, title, start: { date: day }, end: { date: day } }, counts })
const opened = { gathering, counts }
const longTitle = 'W'.repeat(100)
const longNeighbours = { upcoming: [listed(4, longTitle, '2099-02-01'), opened, listed(6, longTitle, '2099-04-01')], past: [], projects: [] }
const firstOfTwo = { upcoming: [opened, listed(6, 'Summer party', '2099-04-01')], past: [], projects: [] }

const onlyOne = { upcoming: [opened], past: [], projects: [] }
const shortPrevious = { upcoming: [listed(4, 'Probe', '2099-02-01'), opened], past: [], projects: [] }

const neighbours = (page: Page) => page.getByRole('navigation', { name: 'Previous and next gathering' }).getByRole('link')

async function textIsCut(link: Locator): Promise<boolean> {
  return link.locator('span').evaluate((text) => getComputedStyle(text).textOverflow === 'ellipsis' && text.scrollWidth > text.clientWidth)
}

for (const [width, fontSize] of [[1280, '100%'], [390, '100%'], [320, '100%'], [390, '200%']] as const) {
  test(`long titles of both neighbours are cut on one line at ${width} px with text at ${fontSize}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await serve(page)
    await page.route('**/api/gatherings', (route) => route.fulfill({ json: longNeighbours }))
    await open(page, '/gatherings/5')
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, fontSize)
    await untilSettled(page)
    const [previous, next] = [neighbours(page).first(), neighbours(page).last()]
    const [row, left, right] = [await boxOf(neighbours(page).first().locator('..')), await boxOf(previous), await boxOf(next)]
    const rem = 16 * (parseInt(fontSize) / 100)
    expect(left.top).toBe(right.top)
    expect(left.left, 'previous link at the left edge').toBeCloseTo(row.left, 0)
    expect(right.right, 'next link at the right edge').toBeCloseTo(row.right, 0)
    for (const [link, box] of [[previous, left], [next, right]] as const) {
      expect(await textIsCut(link)).toBe(true)
      expect(box.width).toBeLessThanOrEqual(row.width / 2)
      expect(box.bottom - box.top).toBeGreaterThanOrEqual(2.75 * rem)
      const arrow = await boxOf(link.locator('svg'))
      expect(arrow.width, 'width of the arrow').toBeCloseTo(rem, 0)
      expect(arrow.left).toBeGreaterThanOrEqual(box.left)
      expect(arrow.right).toBeLessThanOrEqual(box.right + 0.5)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}

for (const locale of ['en-US', 'de-DE']) {
  test.describe(`in ${locale}`, () => {
    test.use({ locale })

    test('fixed texts of disabled links wrap without a cut at 390 px with text at 200%', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await serve(page)
      await page.route('**/api/gatherings', (route) => route.fulfill({ json: onlyOne }))
      await open(page, '/gatherings/5')
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await untilSettled(page)
      const links = page.locator('nav a[aria-disabled="true"]')
      await expect(links).toHaveCount(2)
      for (const link of await links.all()) {
        const box = await boxOf(link)
        const text = await boxOf(link.locator('span'))
        expect(await textIsCut(link)).toBe(false)
        expect(text.left).toBeGreaterThanOrEqual(box.left)
        expect(text.right).toBeLessThanOrEqual(box.right + 0.5)
        expect(text.top).toBeGreaterThanOrEqual(box.top)
        expect(text.bottom).toBeLessThanOrEqual(box.bottom)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}

for (const [width, list] of [[1280, onlyOne], [390, onlyOne], [320, onlyOne], [390, longNeighbours]] as const) {
  test(`row is 2.75rem high at ${width} px with ${list.upcoming.length} gatherings`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await serve(page)
    await page.route('**/api/gatherings', (route) => route.fulfill({ json: list }))
    await open(page, '/gatherings/5')
    await untilSettled(page)
    const row = await boxOf(page.getByRole('navigation', { name: 'Previous and next gathering' }))
    expect(row.bottom - row.top).toBeCloseTo(44, 0)
  })
}

test('a short previous title leaves the rest of its half without a link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  await serve(page)
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: shortPrevious }))
  await open(page, '/gatherings/5')
  const previous = neighbours(page).first()
  await expect(previous).toHaveText('Probe')
  const [link, text] = [await boxOf(previous), await boxOf(previous.locator('span'))]
  expect(link.right).toBeCloseTo(text.right, 0)
})

for (const width of [1280, 390]) {
  test(`main heading keeps its place when the list of gatherings arrives late at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await serve(page)
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/api/gatherings', async (route) => {
      await released
      await route.fulfill({ json: longNeighbours })
    })
    await open(page, '/gatherings/5')
    await untilSettled(page)
    await expect(neighbours(page)).toHaveText(['Previous gathering', 'Next gathering'])
    const heading = page.getByRole('heading', { level: 1 })
    const before = await boxOf(heading)
    release()
    await expect(neighbours(page)).toHaveText([longTitle, longTitle])
    const after = await boxOf(heading)
    expect(Math.abs(after.top - before.top)).toBeLessThanOrEqual(1)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`page with one disabled link has no axe violation in the ${colorScheme} scheme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await serve(page)
    await page.route('**/api/gatherings', (route) => route.fulfill({ json: firstOfTwo }))
    await open(page, '/gatherings/5')
    await expect(neighbours(page)).toHaveText(['Previous gathering', 'Summer party'])
    await expect(neighbours(page).first()).toHaveAttribute('aria-disabled', 'true')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([])
  })
}
