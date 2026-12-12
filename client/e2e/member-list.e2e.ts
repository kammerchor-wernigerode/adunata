/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

test.use({ locale: 'en-US' })

const sections = Array.from({ length: 13 }, (_, index) => ({
  id: index + 1,
  name: `${index + 1} ${'Weihnachtsoratorium'.repeat(6)}`.slice(0, 100),
}))
const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const members = [organizer, ...sections.map((section) => ({ ...organizer, id: 100 + section.id, lastName: `Member ${section.id}`, mail: `m${section.id}@example.org`, organizer: false, sectionId: section.id }))]

/** Serves an organizer's session, the members and 13 sections with long names, so the page needs neither a sign-in link nor stored data. */
async function openMemberList(page: Page): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/members', (route) => route.fulfill({ json: members }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: sections }))
  await page.goto('/members')
  await expect(page.getByRole('link', { name: 'Ada Lovelace' })).toBeVisible()
}

/** How the page and the chips of the group "Sections" lay out at a width of the viewport and a size of the text, measured once the fonts of the client have loaded. */
async function layoutAt(page: Page, width: number, fontSize: string) {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await page.evaluate(() => document.fonts.ready)
  const summary = page.locator('summary', { hasText: 'More filters' })
  if (await summary.isVisible()) {
    const details = page.locator('details', { has: summary })
    if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) await summary.click()
  }
  return page.getByRole('toolbar', { name: 'Sections' }).evaluate((group) => {
    const viewport = document.documentElement.clientWidth
    const chips = [...group.querySelectorAll('button')].map((chip) => chip.getBoundingClientRect())
    return {
      fits: document.documentElement.scrollWidth <= viewport,
      chipsInside: chips.every((chip) => chip.left >= 0 && chip.right <= viewport),
    }
  })
}

test('member list with long names of sections scrolls only vertically', async ({ page }) => {
  await openMemberList(page)
  for (const [width, fontSize] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    expect(await layoutAt(page, width, fontSize), `${width} px with text at ${fontSize}`).toEqual({ fits: true, chipsInside: true })
  }
})

test('label of the group "Sections" stays beside the first line of wrapped chips', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  await openMemberList(page)
  const group = page.getByRole('toolbar', { name: 'Sections' })
  const label = page.getByText('Sections', { exact: true })
  const first = (await group.getByRole('button').first().boundingBox())!
  const last = (await group.getByRole('button').last().boundingBox())!
  const box = (await label.boundingBox())!
  expect(last.y, 'chips wrap').toBeGreaterThan(first.y + first.height)
  expect(box.x + box.width, 'label left of the chips').toBeLessThanOrEqual(first.x)
  expect(box.y, 'label on the first line').toBeGreaterThanOrEqual(first.y)
  expect(box.y + box.height, 'label on the first line').toBeLessThanOrEqual(first.y + first.height)
})
