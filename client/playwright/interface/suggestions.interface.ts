/// <reference lib="dom" />
import { expect, test, type Page } from '../support/fixtures.ts'
import { boxOf, gathering, open, serve } from './organizer-area.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const longTitle = 'W'.repeat(100)
const titles = [longTitle, 'Winter concert', 'Workshop', 'Weekend', 'Walk']
const past = titles.map((title, index) => ({ gathering: { ...gathering, id: 10 + index, title, places: ['Wernigerode'] }, counts }))

const heightOf = ({ top, bottom }: { top: number; bottom: number }) => bottom - top

async function openForm(page: Page) {
  await serve(page)
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: { upcoming: [], past, projects: [] } }))
  await open(page, '/gatherings/new')
}

test('a clicked place becomes the only entry and the focus stays in the input', async ({ page }) => {
  await openForm(page)
  const places = page.getByRole('combobox', { name: 'Places' })
  await places.pressSequentially('wer')
  await page.getByRole('option', { name: 'Wernigerode' }).click()
  await expect(page.getByRole('list', { name: 'Chosen places' }).getByRole('listitem')).toHaveText([/^Wernigerode/])
  await expect(places).toHaveValue('')
  await expect(places).toBeFocused()
  await expect(page.getByRole('listbox')).toHaveCount(0)
})

test('suggestions stay inside the window at 390 px with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openForm(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  const title = page.getByRole('combobox', { name: 'Title' })
  await title.pressSequentially('w')
  const list = page.getByRole('listbox', { name: 'Title' })
  await expect(list.getByRole('option')).toHaveCount(5)
  await untilSettled(page)
  const [field, box] = [await boxOf(title), await boxOf(list)]
  expect(box.left).toBeCloseTo(field.left, 0)
  expect(box.width).toBeCloseTo(field.width, 0)
  expect(box.top).toBeGreaterThanOrEqual(0)
  expect(box.right).toBeLessThanOrEqual(390)
  expect(box.bottom).toBeLessThanOrEqual(844)
  for (const option of await list.getByRole('option').all()) {
    expect(await option.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    expect(heightOf(await boxOf(option))).toBeGreaterThanOrEqual(2.75 * 32)
  }
  const long = await boxOf(list.getByRole('option', { name: longTitle }))
  expect(heightOf(long), 'long title on several lines').toBeGreaterThan(2 * 2.75 * 32)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await title.press('ArrowUp')
  const last = await boxOf(list.getByRole('option').last())
  expect(last.bottom, 'marked suggestion scrolled into view').toBeLessThanOrEqual(box.bottom)
})
