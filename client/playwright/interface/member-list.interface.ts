/// <reference lib="dom" />
import { chosenChips, expectFill, pageColour, tokenColour, unchosenChips } from '../support/fill.ts'
import { expect, test, type Page } from '../support/fixtures.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const sections = Array.from({ length: 13 }, (_, index) => ({
  id: index + 1,
  name: `${index + 1} ${'Weihnachtsoratorium'.repeat(6)}`.slice(0, 100),
}))
const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true }
const labels = [...sections.map((section) => `${section.name} 1`), 'No section 1']
const members = [organizer, ...sections.map((section) => ({ ...organizer, id: 100 + section.id, lastName: `Member ${section.id}`, mail: `m${section.id}@example.org`, sectionId: section.id }))]

/** Serves an organizer's session, the given members and 13 sections with long names, so the page needs neither a sign-in link nor stored data. */
async function openMemberList(page: Page, served = members): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/members', (route) => route.fulfill({ json: served }))
  await page.route('**/api/organizers', (route) => route.fulfill({ json: [organizer.id] }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: sections }))
  await page.goto('/members')
  await expect(page.getByRole('link', { name: 'Ada Lovelace' })).toBeVisible()
}

/** How the page and the chips of the group "Sections" lay out, and the text of each chip, at a narrow width of the viewport and a size of the text, measured with "More filters" open once the fonts of the client have loaded. */
async function layoutAt(page: Page, width: number, fontSize: string) {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await untilSettled(page)
  const moreFilters = page.getByRole('button', { name: /^More filters/ })
  await expect(moreFilters).toBeVisible()
  if ((await moreFilters.getAttribute('aria-expanded')) !== 'true') await moreFilters.click()
  const toolbar = page.getByRole('toolbar', { name: 'Sections' })
  await expect(toolbar).toBeVisible()
  await untilSettled(page)
  return toolbar.evaluate((group) => {
    const viewport = document.documentElement.clientWidth
    const chips = [...group.querySelectorAll('button')]
    return {
      fits: document.documentElement.scrollWidth <= viewport,
      chipsInside: chips.every((chip) => chip.getBoundingClientRect().left >= 0 && chip.getBoundingClientRect().right <= viewport),
      chipsWhole: chips.every((chip) => chip.scrollWidth <= chip.clientWidth),
      labels: chips.map((chip) => chip.textContent),
    }
  })
}

test('member list with long names of sections scrolls only vertically', async ({ page }) => {
  await openMemberList(page)
  for (const [width, fontSize] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    expect(await layoutAt(page, width, fontSize), `${width} px with text at ${fontSize}`).toEqual({ fits: true, chipsInside: true, chipsWhole: true, labels })
  }
})

test('wide member list never paints the disclosure "More filters"', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  await page.addInitScript(() => {
    const record = window as unknown as { framesWithMoreFilters: number }
    record.framesWithMoreFilters = 0
    const check = () => {
      if ([...document.querySelectorAll('button')].some((button) => button.textContent.startsWith('More filters'))) record.framesWithMoreFilters += 1
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
  await openMemberList(page)
  await expect(page.getByRole('toolbar', { name: 'Sections' }).getByRole('button').first()).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { framesWithMoreFilters: number }).framesWithMoreFilters)).toBe(0)
})

const scrollBarWidth = 15

test('member list beside the sidebar on a page 992 px wide shows the chips without a disclosure and its rows in columns', async ({ page }) => {
  await page.setViewportSize({ width: 992 + scrollBarWidth, height: 844 })
  await openMemberList(page)
  expect(await page.evaluate(() => document.body.getBoundingClientRect().width)).toBe(992)
  await expect(page.locator('[data-slot=sidebar]')).toBeVisible()
  await expect(page.getByRole('toolbar', { name: 'Sections' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^More filters/ })).toHaveCount(0)
  const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Ada Member 1', exact: true }) })
  const [name, section] = [await row.getByRole('link').boundingBox(), await row.getByText(sections[0]!.name).boundingBox()]
  expect(section!.x, 'section in a column beside the name').toBeGreaterThanOrEqual(name!.x + name!.width)
  const mail = page.getByText(organizer.mail, { exact: true })
  const lineHeight = await mail.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight))
  expect((await mail.boundingBox())!.height, 'mail address on one line').toBeLessThan(2 * lineHeight)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('label of the group "Sections" stays beside the first line of wrapped chips', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  await openMemberList(page)
  const toolbar = page.getByRole('toolbar', { name: 'Sections' })
  await expect(toolbar).toBeVisible()
  await untilSettled(page)
  const { first, last, box } = await toolbar.evaluate((group) => {
    const chips = group.querySelectorAll('button')
    return {
      first: chips[0]!.getBoundingClientRect().toJSON() as DOMRect,
      last: chips[chips.length - 1]!.getBoundingClientRect().toJSON() as DOMRect,
      box: document.getElementById(group.getAttribute('aria-labelledby')!)!.getBoundingClientRect().toJSON() as DOMRect,
    }
  })
  expect(last.y, 'chips wrap').toBeGreaterThan(first.y + first.height)
  expect(box.x + box.width, 'label left of the chips').toBeLessThanOrEqual(first.x)
  expect(box.y, 'label on the first line').toBeGreaterThanOrEqual(first.y)
  expect(box.y + box.height, 'label on the first line').toBeLessThanOrEqual(first.y + first.height)
})

test('controls of the member list take the page colour and keep their edges in forced colours', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openMemberList(page)
  const moreFilters = page.getByRole('button', { name: /^More filters/ })
  await moreFilters.click()
  await page.getByRole('toolbar', { name: 'Sections' }).getByRole('button').first().click()
  await page.mouse.move(0, 0)
  const search = page.getByRole('searchbox', { name: 'Search by name or mail address' })
  const chips = page.locator('main').locator('[data-slot="radio-group-chip"], [data-slot="toggle-group-item"]')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const background = await pageColour(page)
    await expectFill(search, background, `search field in ${colorScheme} mode`)
    await expectFill(moreFilters, background, `expanded trigger "More filters" in ${colorScheme} mode`)
    await expectFill(chips.and(page.locator(unchosenChips)), background, `chip not chosen in ${colorScheme} mode`)
    await expectFill(chips.and(page.locator(chosenChips)), await tokenColour(page, '--selected'), `chosen chip in ${colorScheme} mode`)
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  for (const control of [search, moreFilters, ...(await chips.and(page.locator(unchosenChips)).all())]) {
    await expect(control).toHaveCSS('border-top-width', '1px')
  }
  const highlight = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.color = 'Highlight'
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  })
  for (const chosen of await chips.and(page.locator(chosenChips)).all()) {
    await expect(chosen).toHaveCSS('border-top-width', '3px')
    await expect(chosen).toHaveCSS('border-top-color', highlight)
  }
  await page.emulateMedia({ forcedColors: 'none' })
})

test('paging buttons of the member list keep the colour of a card and an edge', async ({ page }) => {
  const many = [organizer, ...Array.from({ length: 30 }, (_, index) => ({ ...organizer, id: 200 + index, lastName: `Member ${index + 1}`, mail: `p${index + 1}@example.org` }))]
  await openMemberList(page, many)
  const paging = page.getByRole('navigation', { name: 'Pages' })
  const previous = paging.getByRole('button', { name: 'Previous' })
  const next = paging.getByRole('button', { name: 'Next' })
  await next.click()
  await expect(next).toBeDisabled()
  await expect(previous).toBeEnabled()
  await page.mouse.move(0, 0)
  const buttons = [
    { button: previous, state: 'enabled "Previous" on the last page' },
    { button: next, state: 'disabled "Next" on the last page' },
  ]
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const card = await tokenColour(page, '--card')
    const edge = await tokenColour(page, '--input')
    for (const { button, state } of buttons) {
      const what = `${state} in ${colorScheme} mode`
      await expectFill(button, card, what)
      await expect(button, `edge width of ${what}`).toHaveCSS('border-top-width', '1px')
      await expect(button, `edge colour of ${what}`).toHaveCSS('border-top-color', edge)
    }
  }
})
