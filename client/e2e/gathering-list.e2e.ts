/// <reference lib="dom" />
import { chosenChips, expectFill, pageColour, tokenColour, unchosenChips } from './fill.ts'
import { expect, test, type Page } from './fixtures.ts'
import { checkTriggerSpanningCard } from './foldTrigger.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US' })

const longName = 'Weihnachtsoratorium'.repeat(6).slice(0, 100)
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0 }
const gathering = {
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  description: null,
  cancelled: false,
  deadlinePassed: false,
}
const list = {
  upcoming: [{ gathering: { ...gathering, id: 1, start: { date: '2099-12-04' }, end: { date: '2099-12-06' }, begun: false, ended: false, projectIds: [1], projects: [{ id: 1, name: longName }] }, counts }],
  past: [{ gathering: { ...gathering, id: 2, title: 'Autumn camp', start: { date: '2025-10-01' }, end: { date: '2025-10-04' }, begun: true, ended: true, projectIds: [], projects: [] }, counts }],
  projects: [{ id: 1, name: longName, description: null, firstDay: '2099-12-04', lastDay: '2099-12-06', gatheringCount: 1, past: false, activeLineUpCount: 0 }],
}

/** Serves an organizer's session and the gathering list, so the page needs neither a sign-in link nor stored data. */
async function openGatheringList(page: Page, projects = list.projects): Promise<void> {
  await page.route('**/api/session', (route) =>
    route.fulfill({ json: { id: 1, firstName: 'Ada', lastName: 'Lovelace' } }),
  )
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: { ...list, projects } }))
  await page.goto('/gatherings')
  await expect(page.getByRole('heading', { level: 2, name: 'Current projects' })).toBeVisible()
}

async function resize(page: Page, width: number, fontSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await untilSettled(page)
}

/** How the page and the head of the group lay out at a width of the viewport and a size of the text, measured once the fonts of the client have loaded. */
async function layoutAt(page: Page, width: number, fontSize: string) {
  await resize(page, width, fontSize)
  return page.getByRole('heading', { level: 3 }).filter({ has: page.getByRole('link') }).evaluate((head) => {
    const [name, span] = [head.querySelector('a')!, head.querySelector('span')!].map((element) => element.getBoundingClientRect())
    const viewport = document.documentElement.clientWidth
    return {
      fits: document.documentElement.scrollWidth <= viewport,
      nameInside: name!.left >= 0 && name!.right <= viewport,
      nameWhole: head.querySelector('a')!.textContent,
      spanBelow: span!.top >= name!.bottom - 1,
    }
  })
}

test('gathering list by project reflows a long name of a project', async ({ page }) => {
  await openGatheringList(page)
  for (const [width, fontSize] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    expect(await layoutAt(page, width, fontSize), `${width} px with text at ${fontSize}`).toEqual({ fits: true, nameInside: true, nameWhole: longName, spanBelow: true })
  }
})

async function rowsAt(page: Page, width: number, fontSize: string) {
  await resize(page, width, fontSize)
  return page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Current projects' }) }).evaluate((section) => {
    const rows = [...section.querySelectorAll('li')].map((row) => {
      const link = row.querySelector('a')!
      const [box, name, span] = [row, link, row.querySelector('span')!].map((element) => element.getBoundingClientRect())
      return {
        name: link.textContent,
        nameInside: name!.left >= box!.left && name!.right <= box!.right && name!.top >= box!.top && name!.bottom <= box!.bottom,
        nameWraps: name!.height > 2 * Number.parseFloat(getComputedStyle(link).fontSize),
        spanBelow: span!.top >= name!.bottom - 1,
        spanBeside: span!.left >= name!.right,
        spanLeft: span!.left,
      }
    })
    return { fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth, rows }
  })
}

test('gathering list by date reflows a long name of a project and lines up the spans on a wide screen', async ({ page }) => {
  await openGatheringList(page, [...list.projects, { ...list.projects[0]!, id: 2, name: 'Passion' }])
  await page.getByRole('radio', { name: 'By date' }).click()
  for (const [width, fontSize] of [
    [320, '100%'],
    [390, '100%'],
    [390, '200%'],
  ] as const) {
    const { fits, rows } = await rowsAt(page, width, fontSize)
    expect(fits, `${width} px with text at ${fontSize}`).toBe(true)
    expect(rows[0], `${width} px with text at ${fontSize}`).toMatchObject({ name: longName, nameInside: true, spanBelow: true })
  }
  const { fits, rows } = await rowsAt(page, 1280, '100%')
  expect(fits).toBe(true)
  expect(rows).toMatchObject([
    { name: longName, nameInside: true, nameWraps: true, spanBeside: true },
    { name: 'Passion', nameInside: true, spanBeside: true },
  ])
  expect(rows[0]!.spanLeft).toBe(rows[1]!.spanLeft)
})

test('sub-heading "Past" under "Without project" takes the sans serif at 600', async ({ page }) => {
  await openGatheringList(page)
  const style = (element: Element) => ({ family: getComputedStyle(element).fontFamily, weight: getComputedStyle(element).fontWeight })
  const section = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Without project' }) })
  const past = await section.getByRole('heading', { level: 3, name: 'Past' }).evaluate(style)
  const heading = await page.getByRole('heading', { level: 2, name: 'Without project' }).evaluate(style)
  const groupHead = await page.getByRole('heading', { level: 3 }).filter({ has: page.getByRole('link') }).evaluate(style)
  const body = await page.locator('body').evaluate(style)
  expect(past).toEqual({ family: body.family, weight: '600' })
  expect(heading.weight).toBe('650')
  expect(groupHead).toEqual({ family: heading.family, weight: '650' })
  expect(heading.family).not.toBe(body.family)
})

test('year of past gatherings shares the edges of its card and takes the type of a heading', async ({ page }) => {
  await openGatheringList(page)
  const year = page.getByRole('button', { name: /^2025/ })
  await expect(year).toBeVisible()
  const type = await year.evaluate((button) => ({
    weight: getComputedStyle(button).fontWeight,
    family: getComputedStyle(button).fontFamily === getComputedStyle(document.querySelector('h2')!).fontFamily,
  }))
  expect(type).toEqual({ weight: '650', family: true })
  await checkTriggerSpanningCard(page, year, 'year of past gatherings')
})

test('order chips of the gathering list take the page colour', async ({ page }) => {
  await openGatheringList(page)
  await page.mouse.move(0, 0)
  const order = page.getByRole('radiogroup', { name: 'Order' })
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expectFill(order.locator(unchosenChips), await pageColour(page), `order chip not chosen in ${colorScheme} mode`)
    await expectFill(order.locator(chosenChips), await tokenColour(page, '--selected'), `chosen order chip in ${colorScheme} mode`)
  }
})
