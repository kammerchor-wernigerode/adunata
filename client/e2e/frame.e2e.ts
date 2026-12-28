/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from './fixtures.ts'

test.use({ locale: 'en-US', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar'] } })

const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const members = [
  organizer,
  ...Array.from({ length: 40 }, (_, index) => ({ ...organizer, id: 100 + index, lastName: `Member ${index}`, mail: `m${index}@example.org`, organizer: false, sectionId: 1 })),
]
const sections = [{ id: 1, name: 'Alto' }]
const gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  firstDay: '2099-03-12',
  lastDay: '2099-03-14',
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const totals = { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
const project = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2099-03-12', lastDay: '2099-03-14', gatheringCount: 1, past: false, activeLineUpCount: 41 }
const keys = ['ensemble.name', 'contact.mail', 'legal.imprint-url', 'legal.privacy-url', 'localization.default-language', 'localization.time-zone', 'retention.comment-days', 'retention.response-days', 'http.public-url']
const values: Record<string, string> = { 'localization.default-language': 'en', 'localization.time-zone': 'Europe/Berlin' }
const settings = keys.map((key) => ({ key, value: values[key], source: 'default' }))
const answers: Record<string, unknown> = {
  session: organizer,
  members,
  organizers: [1],
  sections,
  settings: { settings, mailPasswordSet: true },
  projects: [project],
  gatherings: { upcoming: [], past: [], projects: [] },
  'gatherings/5': gathering,
  'gatherings/5/invitations': [],
  'gatherings/5/overview': { rows: [], totals, sections, cancellationMails: 0 },
  'projects/7': project,
  'projects/7/gatherings': { upcoming: [], pastAndCancelled: [] },
  'projects/7/asked': [],
  'projects/7/line-up': members.map(({ id }) => ({ memberId: id })),
}

async function serve(page: Page): Promise<void> {
  for (const [path, json] of Object.entries(answers)) await page.route(`**/api/${path}`, (route) => route.fulfill({ json }))
  await page.route('**/api/members/100', (route) => (route.request().method() === 'DELETE' ? route.fulfill({ status: 204 }) : route.fulfill({ json: members[1] })))
  for (const path of ['invitation', 'project']) await page.route(`**/api/${path}`, (route) => route.fulfill({ status: 404 }))
}

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('The element is not visible')
  return { left: box.x, top: box.y, width: box.width, right: box.x + box.width, bottom: box.y + box.height }
}

const nameOfEnsemble = (page: Page) => page.locator('header span').first()
const mainHeading = (page: Page) => page.getByRole('heading', { level: 1 })
const firstSection = (page: Page) => page.locator('main [data-slot=section]').first()

function near(value: number, expected: number, what: string) {
  expect(Math.abs(value - expected), `${what}: ${value} beside ${expected}`).toBeLessThanOrEqual(1)
}

async function colourAt(page: Page, x: number, y: number): Promise<number[]> {
  const image = await page.screenshot({ clip: { x, y, width: 1, height: 1 } })
  return page.evaluate(async (bytes) => {
    const context = new OffscreenCanvas(1, 1).getContext('2d')!
    context.drawImage(await createImageBitmap(new Blob([new Uint8Array(bytes)])), 0, 0)
    return [...context.getImageData(0, 0, 1, 1).data]
  }, [...image])
}

for (const width of [1280, 390]) {
  test(`header and main heading keep their place across the organizer area at ${width} px`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    const [header, heading] = [await boxOf(nameOfEnsemble(page)), await boxOf(mainHeading(page))]
    near(header.left, heading.left, 'header and heading')
    for (const path of ['/members/100', '/settings', '/settings/contact', '/gatherings/new', '/gatherings']) {
      await open(page, path)
      const [ownHeader, own] = [await boxOf(nameOfEnsemble(page)), await boxOf(mainHeading(page))]
      near(ownHeader.left, header.left, `${path}, left edge of the header`)
      near(own.left, heading.left, `${path}, left edge of the heading`)
      near(own.top, heading.top, `${path}, top of the heading`)
    }
    await open(page, '/gatherings/5')
    const [place, title] = [await boxOf(page.getByText('Drübeck Abbey').first()), await boxOf(mainHeading(page))]
    near(place.left, heading.left, 'left edge of the place line')
    near(place.top, heading.top, 'top of the place line')
    near(title.left, heading.left, 'left edge of the heading below the place line')
    expect(title.top).toBeGreaterThanOrEqual(place.bottom - 1)
  })
}

test('list fills the wide frame, forms the narrow column and a personal link the narrow frame in the middle', async ({ page }) => {
  await serve(page)
  for (const width of [1280, 1920]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    const heading = await boxOf(mainHeading(page))
    near((await boxOf(firstSection(page))).width, 62 * 16, `list at ${width} px`)
    for (const path of ['/members/100', '/settings/contact', '/settings/sections/1', '/gatherings/new', '/gatherings/5/invite', '/projects/new']) {
      await open(page, path)
      const section = await boxOf(firstSection(page))
      near(section.left, heading.left, `${path} at ${width} px, left edge`)
      near(section.width, 34 * 16, `${path} at ${width} px, width`)
    }
    await open(page, '/invitation#unknown')
    const section = await boxOf(firstSection(page))
    const room = await page.evaluate(() => document.body.getBoundingClientRect().width)
    near(section.width, 32 * 16, `personal link at ${width} px, width`)
    near(section.left + section.width / 2, room / 2, `personal link at ${width} px, middle`)
  }
})

test('line below the heading of the choice of members wraps at the reading width', async ({ page }) => {
  await serve(page)
  const long = 'W'.repeat(100)
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: { ...gathering, title: long } }))
  await page.route('**/api/projects/7', (route) => route.fulfill({ json: { ...project, name: long } }))
  await page.route('**/api/projects/7/gatherings', (route) => route.fulfill({ json: { upcoming: [{ gathering, counts: totals, otherProjects: [] }], pastAndCancelled: [] } }))
  await page.setViewportSize({ width: 1280, height: 844 })
  for (const path of ['/gatherings/5/invite', '/projects/7/invite']) {
    await open(page, path)
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    const line = page.locator('main p').filter({ hasText: long }).first()
    expect((await boxOf(line)).width, path).toBeLessThanOrEqual(34 * 16)
    expect(await line.evaluate((element) => element.scrollWidth <= element.clientWidth), `${path} wraps`).toBe(true)
  }
})

test('frame takes its width from the room around it', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/members')
  await page.locator('body > div').first().evaluate((room) => {
    room.style.width = '800px'
  })
  near((await boxOf(page.getByRole('main'))).width, 800, 'main area')
  near((await boxOf(page.locator('header > div'))).width, 800, 'header')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('message about a deleted member keeps the reading width at the left edge of the frame', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/members/100')
  await page.getByRole('button', { name: 'Delete member' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /^Delete/ }).click()
  const message = page.locator('main [data-slot=alert]').first()
  await expect(message).toBeVisible()
  await expect(page).toHaveURL(/\/members$/)
  const [box, heading] = [await boxOf(message), await boxOf(mainHeading(page))]
  near(box.left, heading.left, 'left edge')
  expect(box.width).toBeLessThanOrEqual(34 * 16)
})

test('header keeps its place on a short page, on a long page and while a dialog is open', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await open(page, '/gatherings')
  const { left } = await boxOf(nameOfEnsemble(page))
  expect(await page.evaluate(() => document.body.getBoundingClientRect().width < window.innerWidth), 'scroll bar takes room').toBe(true)
  await page.getByRole('link', { name: 'Members' }).click()
  await expect(page.getByRole('link', { name: 'Ada Member 0' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
  await page.setViewportSize({ width: 1280, height: 400 })
  await open(page, '/members/100')
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  await page.getByRole('button', { name: 'Delete member' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-scroll-locked')
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
})

test('section runs from edge to edge in the whole frame and is a card in the narrow column at 600 px', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 600, height: 844 })
  await open(page, '/members')
  const room = await page.evaluate(() => document.body.getBoundingClientRect().width)
  const list = await boxOf(firstSection(page))
  near(list.left, 0, 'left edge of the list')
  near(list.right, room, 'right edge of the list')
  await expect(firstSection(page)).toHaveCSS('border-left-width', '0px')
  await open(page, '/members/100')
  near((await boxOf(firstSection(page))).left, 16, 'left edge of the form')
  await expect(firstSection(page)).toHaveCSS('border-left-width', '1px')
})

test('dialog dims the room of the scroll bar like the page', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 400 })
  await open(page, '/members/100')
  await page.getByRole('button', { name: 'Delete member' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  const [room, beside] = [await colourAt(page, 1278, 200), await colourAt(page, 1200, 200)]
  room.forEach((channel, index) => near(channel, beside[index]!, 'colour of the room'))
})

test('bar has the edges of its section or of the card it ends', async ({ page }) => {
  await serve(page)
  for (const path of ['/projects/7/line-up', '/settings/sections/1']) {
    await open(page, path)
    for (const width of [390, 600, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      const bar = await boxOf(page.locator('[data-slot=action-bar]'))
      const card = await boxOf(page.locator('main [data-slot=section]:has([role=checkbox])').last())
      near(bar.left, card.left, `${path} at ${width} px, left edge`)
      near(bar.right, card.right, `${path} at ${width} px, right edge`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    }
  }
})

for (const [width, height] of [
  [1280, 800],
  [390, 844],
] as const) {
  test(`focused field stands above the bar at ${width} by ${height} px`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height })
    for (const path of ['/settings/sections/1', '/settings/contact']) {
      await open(page, path)
      const fields = page.locator('form').locator('input:not([aria-hidden=true]), textarea, [role=checkbox], [role=radio]')
      await fields.first().focus()
      const last = fields.last()
      const covered: string[] = []
      const steps = await page.locator('form').locator('input, textarea, button, a').count()
      for (let step = 0; step < steps; step++) {
        const focus = await page.evaluate(() => {
          const element = document.activeElement!
          const bar = document.querySelector('[data-slot=action-bar]')!
          const above = element.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top
          return { inBar: bar.contains(element), above, html: element.outerHTML.slice(0, 80) }
        })
        if (focus.inBar) break
        if (!focus.above) covered.push(focus.html)
        if (await last.evaluate((element) => element === document.activeElement)) break
        await page.keyboard.press('Tab')
      }
      expect(covered, path).toEqual([])
      await expect(last, path).toBeFocused()
    }
  })
}
