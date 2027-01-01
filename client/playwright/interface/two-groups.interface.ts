/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { boxOf, gathering, near, open, project, roomOfScrollBar, serve, totals } from './organizer-area.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const days = { start: { date: '2099-03-12' }, end: { date: '2099-03-14' } }
const inProject = { ...gathering, projectIds: [7], projects: [{ id: 7, name: project.name }] }
const row = { invitationId: 9, firstName: 'Ada', lastName: 'Member 0', status: 'pending', outsideSpan: false, linkActive: true, notified: true, active: true, remindable: true, notifiable: false, mail: 'sent' }
const entry = {
  memberId: 100,
  firstName: 'Ada',
  lastName: 'Member 0',
  active: true,
  asked: false,
  link: { state: 'active', mail: 'sent' },
  gatherings: [{ id: 5, title: gathering.title, ...days, cancelled: false, ended: false, invitationId: 9, status: 'pending', notified: true, takenOut: false, keptBy: [] }],
  declines: [],
  notifiable: false,
  remindable: true,
}
const askedEntry = { ...entry, memberId: 101, asked: true, gatherings: [], declines: [{ gatheringId: 5, title: gathering.title, ...days }], remindable: false }
const sections = [{ id: 1, name: 'Alto' }, { id: 2, name: 'Bass' }]
const lineUp = Array.from({ length: 41 }, (_, index) => ({
  memberId: 100 + index,
  firstName: 'Ada',
  lastName: `Member ${index}`,
  sectionId: 1 + (index % 2),
  active: true,
  counts: { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 },
  lapsingAcceptances: 0,
  notifiable: false,
  remindable: true,
  linkActive: true,
}))
const asked = [{ memberId: 101, firstName: 'Grace', lastName: 'Asked', active: true, declineCount: 1 }]

const invitation = '/gatherings/5/invitations/9'
const member = '/projects/7/members/100'
const askedMember = '/projects/7/members/101'
const form = '/gatherings/new'
const projectPage = '/projects/7'
const fourPages = [form, invitation, member, projectPage]

const mainHeading = (page: Page) => page.getByRole('heading', { level: 1 })
const groupOf = (page: Page, side: 'left' | 'right') => page.locator(`[data-group=${side}]`)
const sectionOf = (page: Page, heading: string) => page.locator('main section').filter({ has: page.getByRole('heading', { name: heading }) })
const firstCard = (page: Page) => page.locator('main [data-slot=section]').first()
const titleField = (page: Page) => page.getByRole('combobox', { name: 'Title' })
const projects = (page: Page) => page.getByRole('group', { name: 'Projects' })

async function answer(page: Page, path: string, json: unknown): Promise<void> {
  await page.route(`**/api/${path}`, (route) => (route.request().method() === 'GET' ? route.fulfill({ json }) : route.fallback()))
}

async function serveGroups(page: Page): Promise<void> {
  await serve(page)
  await answer(page, 'sections', sections)
  await answer(page, 'gatherings/5', inProject)
  await answer(page, 'legal-links', { privacyUrl: 'https://example.org/privacy', imprintUrl: 'https://example.org/imprint' })
  await answer(page, 'gatherings/5/overview', { rows: [row], totals, sections, cancellationMails: 0, leftToInvite: 0 })
  await answer(page, 'gatherings/5/line-up', [{ invitationId: 9, memberId: 100, firstName: 'Ada', lastName: 'Member 0', active: true, status: 'pending', notified: true, takenOut: false }])
  await answer(page, 'projects/7/line-up/100', entry)
  await answer(page, 'projects/7/line-up/101', askedEntry)
  await answer(page, 'projects/7/line-up', lineUp)
  await answer(page, 'projects/7/asked', asked)
  await answer(page, 'projects/7/gatherings', { upcoming: [{ gathering: inProject, counts: { ...totals, pending: 41, notified: 41 }, otherProjects: [] }], pastAndCancelled: [] })
}

async function resize(page: Page, width: number, height = 900): Promise<void> {
  await page.setViewportSize({ width: width + (await roomOfScrollBar(page)), height })
  await untilSettled(page)
}

async function show(page: Page, path: string, width: number, height = 900): Promise<void> {
  await page.setViewportSize({ width, height })
  await open(page, path)
  await resize(page, width, height)
}

async function scrollsOnlyVertically(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
}

async function sideBySide(page: Page): Promise<boolean> {
  return groupOf(page, 'left').evaluate((group) => getComputedStyle(group.parentElement!).display === 'grid')
}

async function untilNextFrame(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))))
}

async function tabUntil(page: Page, last: Locator): Promise<string[]> {
  const names: string[] = []
  await mainHeading(page).evaluate((heading) => {
    heading.tabIndex = -1
    heading.focus()
  })
  for (let step = 0; step < 60; step++) {
    await page.keyboard.press('Tab')
    names.push(await page.evaluate(() => document.activeElement!.closest('[data-group]')?.getAttribute('data-group') ?? 'above'))
    if (await last.evaluate((element) => element === document.activeElement)) return names
  }
  throw new Error('The focus did not reach the last control')
}

test.beforeEach(async ({ page }) => {
  await serveGroups(page)
})

test('sidebar, main heading and left group keep their left edge on every page with two groups', async ({ page }) => {
  for (const width of [1280, 1728, 1920, 2560]) {
    await show(page, '/members', width)
    const [sidebar, heading] = [await boxOf(page.locator('[data-slot=sidebar]')), await boxOf(mainHeading(page))]
    for (const path of fourPages) {
      await show(page, path, width)
      const at = `${path} at ${width} px`
      near((await boxOf(page.locator('[data-slot=sidebar]'))).left, sidebar.left, `${at}, sidebar`)
      near((await boxOf(mainHeading(page))).left, heading.left, `${at}, heading`)
      const start = path === form ? firstCard(page) : page.locator('[data-group=left] > *').first()
      near((await boxOf(start)).left, heading.left, `${at}, left group`)
      expect(await scrollsOnlyVertically(page), at).toBe(true)
    }
  }
})

test('text at 200 % puts the groups below each other until both fit', async ({ page }) => {
  for (const [width, together] of [
    [1280, []],
    [2560, [form, invitation, member]],
  ] as const) {
    for (const path of fourPages) {
      await show(page, path, width)
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await untilSettled(page)
      expect(await sideBySide(page), `${path} at ${width} px`).toBe((together as readonly string[]).includes(path))
      expect(await scrollsOnlyVertically(page), `${path} at ${width} px`).toBe(true)
    }
  }
})

test('groups stand below each other in a window without the sidebar', async ({ page }) => {
  for (const [width, textSize] of [
    [928, '100%'],
    [960, '100%'],
    [991, '100%'],
    [1920, '200%'],
  ] as const) {
    for (const path of fourPages) {
      await show(page, path, width)
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size
      }, textSize)
      await untilSettled(page)
      const at = `${path} at ${width} px with text at ${textSize}`
      await expect(page.getByRole('button', { name: 'Menu' }), at).toBeVisible()
      expect(await sideBySide(page), at).toBe(false)
      expect(await scrollsOnlyVertically(page), at).toBe(true)
    }
  }
})

test('sections of an invitation and of a member keep a band of 8 px between the groups on a phone', async ({ page }) => {
  for (const [path, first, second, third] of [
    [invitation, null, 'Personal link', 'This gathering'],
    [member, 'Gatherings', 'Link to the project', 'Line-up'],
  ] as const) {
    await show(page, path, 390)
    const boxes = [await boxOf(first ? sectionOf(page, first) : firstCard(page)), await boxOf(sectionOf(page, second)), await boxOf(sectionOf(page, third))]
    for (const box of boxes) {
      near(box.left, 0, `${path}, left edge`)
      near(box.right, 390, `${path}, right edge`)
    }
    near(boxes[1]!.top - boxes[0]!.bottom, 8, `${path}, band between the groups`)
    near(boxes[2]!.top - boxes[1]!.bottom, 8, `${path}, band inside the second group`)
  }
})

test('response stands beside link and gathering from 1184 px', async ({ page }) => {
  await show(page, invitation, 1184)
  const link = sectionOf(page, 'Personal link')
  const off = sectionOf(page, 'This gathering')
  let [response, right, below] = [await boxOf(firstCard(page)), await boxOf(link), await boxOf(off)]
  near(right.left, response.right + 32, 'gap')
  near(right.top, response.top, 'top edge')
  near(below.top, right.bottom + 16, 'second section at the right')
  await resize(page, 1183)
  ;[response, right, below] = [await boxOf(firstCard(page)), await boxOf(link), await boxOf(off)]
  near(right.top, response.bottom + 16, 'link below the response')
  near(below.top, right.bottom + 16, 'gathering below the link')
  for (const box of [response, right, below]) near(box.width, 34 * 16, 'width')
})

test('invitation without a line-up shows the link alone at the right and a closed one shows nothing there', async ({ page }) => {
  await answer(page, 'gatherings/5', gathering)
  await show(page, invitation, 1280)
  await expect(sectionOf(page, 'Personal link')).toBeVisible()
  expect(await sideBySide(page)).toBe(true)
  await expect(groupOf(page, 'right').locator('section')).toHaveCount(1)
  for (const closed of [{ cancelled: true }, { begun: true, ended: true }]) {
    await answer(page, 'gatherings/5', { ...inProject, ...closed })
    await show(page, invitation, 1920)
    await expect(firstCard(page)).toBeVisible()
    await expect(groupOf(page, 'right').locator('section')).toHaveCount(0)
    expect(await sideBySide(page)).toBe(false)
    near((await boxOf(firstCard(page))).width, 34 * 16, 'width of the response')
  }
})

test('long title of a gathering neither parts the two groups nor scrolls the page sideways', async ({ page }) => {
  const title = 'W'.repeat(100)
  await answer(page, 'gatherings/5', { ...inProject, title })
  await show(page, invitation, 1280)
  await expect(page.getByRole('navigation', { name: 'Parent pages' }).getByRole('link', { name: title })).toBeVisible()
  expect(await sideBySide(page)).toBe(true)
  const daysLine = await boxOf(page.getByRole('main').getByText('Thu, March 12 – Sat, March 14, 2099'))
  expect(daysLine.bottom).toBeLessThanOrEqual(Math.min((await boxOf(groupOf(page, 'left'))).top, (await boxOf(groupOf(page, 'right'))).top))
  expect(await scrollsOnlyVertically(page)).toBe(true)
})

test('focus passes the left group before the right one', async ({ page }) => {
  await show(page, invitation, 1280)
  const onInvitation = await tabUntil(page, page.getByRole('button', { name: 'Revoke link' }))
  expect(onInvitation.join(' ')).toMatch(/^(left )+(right ?)+$/)
  await show(page, projectPage, 1920)
  const onProject = await tabUntil(page, page.getByRole('link', { name: 'Set line-up' }))
  expect(onProject.join(' ')).toMatch(/^above (left )+(right ?)+$/)
})

test('page of a member in a project shows two groups from 1184 px', async ({ page }) => {
  for (const path of [member, askedMember]) {
    const [gatherings, link, own] = ['Gatherings', 'Link to the project', 'Line-up'].map((name) => sectionOf(page, name)) as [Locator, Locator, Locator]
    await show(page, path, 1184)
    const [left, right] = [await boxOf(gatherings), await boxOf(link)]
    for (const [value, expected] of [[left.left, 272], [left.right, 816], [right.left, 848], [right.right, 1168], [right.top, left.top]] as const) near(value, expected, `${path} at 1184 px`)
    near((await boxOf(own)).top, right.bottom + 16, `${path}, line-up`)
    await resize(page, 1183)
    const stacked = [await boxOf(gatherings), await boxOf(link), await boxOf(own)]
    near(stacked[1]!.top, stacked[0]!.bottom + 16, `${path}, link below`)
    near(stacked[2]!.top, stacked[1]!.bottom + 16, `${path}, line-up below`)
    for (const box of stacked) near(box.width, 1183 - 256 - 32, `${path}, width of the frame`)
    for (const width of [1280, 1920]) {
      await resize(page, width)
      near((await boxOf(gatherings)).width, 544, `${path} at ${width} px, left`)
      near((await boxOf(link)).width, 416, `${path} at ${width} px, right`)
    }
  }
})

test('notice on the page of a member stands above both groups', async ({ page }) => {
  await page.route('**/api/projects/7/**', (route) => (route.request().method() === 'GET' ? route.fallback() : route.fulfill({ status: 204 })))
  await show(page, member, 1280)
  await page.getByRole('button', { name: 'Revoke link' }).click()
  const notice = page.locator('main [data-slot=alert]')
  await expect(notice).toBeVisible()
  const [box, left, right, heading] = [await boxOf(notice), await boxOf(sectionOf(page, 'Gatherings')), await boxOf(sectionOf(page, 'Link to the project')), await boxOf(mainHeading(page))]
  expect(box.top).toBeGreaterThanOrEqual(heading.bottom)
  expect(box.bottom).toBeLessThanOrEqual(Math.min(left.top, right.top))
  expect(box.width).toBeLessThanOrEqual(34 * 16)
})

test('form of a gathering shows the projects beside the data from 1184 px', async ({ page }) => {
  await show(page, form, 1184)
  const line = () => groupOf(page, 'left').evaluate((group) => {
    const style = getComputedStyle(group.parentElement!, '::before')
    return style.content === 'none' ? '' : style.borderLeftWidth
  })
  const wide = await boxOf(titleField(page))
  const [legend, label] = [await boxOf(projects(page).locator('legend')), await boxOf(page.getByText('Title', { exact: true }))]
  near(legend.top, label.top, 'names of the first fields')
  near(legend.left, wide.right + 32, 'gap')
  expect(await line()).toBe('1px')
  await resize(page, 1183)
  const narrow = await boxOf(titleField(page))
  near(narrow.left, wide.left, 'left edge of the title')
  near(narrow.width, wide.width, 'width of the title')
  expect((await boxOf(projects(page))).bottom).toBeLessThanOrEqual(narrow.top)
  near((await boxOf(firstCard(page))).width, 34 * 16, 'card')
  expect(await line()).toBe('')
})

test('form whose projects failed to load shows both groups after "Try again"', async ({ page }) => {
  await page.route('**/api/projects', (route) => route.fulfill({ status: 500 }))
  await show(page, form, 1184)
  await expect(page.getByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeVisible()
  await expect(titleField(page)).toHaveCount(0)
  await answer(page, 'projects', [project])
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(titleField(page)).toBeVisible()
  expect(await sideBySide(page)).toBe(true)
})

test('card of the form is as wide as the frame on a wide screen', async ({ page }) => {
  await show(page, '/gatherings/5/edit', 1920)
  const [card, heading] = [await boxOf(firstCard(page)), await boxOf(mainHeading(page))]
  near(card.width, 62 * 16, 'width')
  near(card.left, heading.left, 'left edge')
})

test('form without a current project stays one group', async ({ page }) => {
  for (const served of [[], [{ ...project, past: true }]]) {
    await answer(page, 'projects', served)
    await show(page, form, 1920)
    await expect(titleField(page)).toBeVisible()
    await expect(projects(page)).toHaveCount(0)
    expect(await sideBySide(page)).toBe(false)
    near((await boxOf(firstCard(page))).width, 34 * 16, 'card')
  }
})

test('unfolding more projects moves no field at the left', async ({ page }) => {
  await answer(page, 'projects', Array.from({ length: 12 }, (_, index) => ({ ...project, id: 7 + index, name: `Project ${index}` })))
  await show(page, form, 1280)
  const fields = groupOf(page, 'left').locator('input, textarea, button')
  const places = () => fields.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top + window.scrollY))
  const before = await places()
  await page.getByRole('button', { name: 'More projects (8)' }).click()
  await expect(page.getByRole('checkbox', { name: 'Project 11' })).toBeVisible()
  expect(await places()).toEqual(before)
})

test('tick, title and focus survive a change of the window', async ({ page }) => {
  await show(page, form, 1280)
  const tick = page.getByRole('checkbox', { name: project.name })
  await tick.check()
  await titleField(page).fill('Concert')
  for (const width of [1000, 960, 1280]) {
    await resize(page, width)
    expect(await sideBySide(page)).toBe(width === 1280)
    await expect(tick).toBeChecked()
    await expect(titleField(page)).toHaveValue('Concert')
    await expect(titleField(page)).toBeFocused()
  }
})

async function fillData(page: Page): Promise<void> {
  await titleField(page).fill('Concert')
  await page.getByRole('combobox', { name: /Place/ }).first().fill('Drübeck')
  for (const name of [/^First day/, /^Last day/]) {
    await page.getByRole('button', { name }).first().click()
    await page.getByRole('dialog').getByRole('gridcell').getByRole('button', { disabled: false }).last().click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
}

async function acceptGatherings(page: Page, title = 'Concert'): Promise<unknown[]> {
  const bodies: unknown[] = []
  await page.route('**/api/gatherings', (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    bodies.push(route.request().postDataJSON())
    return route.fulfill({ status: 201, json: { ...inProject, title } })
  })
  return bodies
}

test('notice after "Save & add another" stands above the projects', async ({ page }) => {
  await acceptGatherings(page)
  for (const width of [1280, 390]) {
    await show(page, form, width)
    const card = async () => (await boxOf(titleField(page))).top - (await boxOf(firstCard(page))).top
    const before = await card()
    await page.getByRole('checkbox', { name: project.name }).check()
    await fillData(page)
    await page.getByRole('button', { name: 'Save & add another' }).click()
    const notice = groupOf(page, 'right').getByRole('status').locator('[data-slot=alert]')
    await expect(notice).toBeVisible()
    const [said, field, title] = [await boxOf(notice), await boxOf(projects(page)), await boxOf(titleField(page))]
    expect(said.bottom).toBeLessThanOrEqual(field.top)
    if (width === 1280) {
      expect(said.left).toBeGreaterThan(title.right)
      near(await card(), before, 'place of the title in the card')
    } else {
      expect(field.bottom).toBeLessThanOrEqual(title.top)
    }
  }
})

test('long word in the title of the saved gathering stays inside the notice at the right', async ({ page }) => {
  const title = 'Jahreshauptversammlungsprobenwochenende'
  await acceptGatherings(page, title)
  await show(page, form, 1184)
  await fillData(page)
  await page.getByRole('button', { name: 'Save & add another' }).click()
  const notice = groupOf(page, 'right').getByRole('status').locator('[data-slot=alert]')
  const link = await boxOf(notice.getByRole('link', { name: title }))
  expect(link.right).toBeLessThanOrEqual((await boxOf(notice)).right)
  expect(await scrollsOnlyVertically(page)).toBe(true)
})

test('message of a failed save stands at the left below the buttons', async ({ page }) => {
  await page.route('**/api/gatherings', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500 }) : route.fallback()))
  await show(page, form, 1280)
  await fillData(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const message = groupOf(page, 'left').getByRole('alert').locator('[data-slot=alert]')
  await expect(message).toBeVisible()
  expect((await boxOf(message)).top).toBeGreaterThanOrEqual((await boxOf(page.getByRole('button', { name: 'Save', exact: true }))).bottom)
})

test('data and projects may be filled in any order', async ({ page }) => {
  const bodies = await acceptGatherings(page)
  const tick = () => page.getByRole('checkbox', { name: project.name }).check()
  for (const steps of [[() => fillData(page), tick], [tick, () => fillData(page)]]) {
    await show(page, form, 1280)
    for (const step of steps) await step()
    const sent = bodies.length
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(() => bodies.length).toBe(sent + 1)
  }
  expect(bodies[0]).toMatchObject({ title: 'Concert', projectIds: [7] })
  expect(bodies[1]).toEqual(bodies[0])
})

test('focus runs through the projects first and then through the data', async ({ page }) => {
  await answer(page, 'projects', [project, { ...project, id: 8, name: 'Second' }])
  for (const width of [1280, 390]) {
    await show(page, form, width)
    expect(await tabUntil(page, titleField(page)), `at ${width} px`).toEqual(['right', 'right', 'left'])
    const controls = 'input:not([aria-hidden=true]), textarea, select, button, a[href], [tabindex]'
    const outside = await groupOf(page, 'right').evaluate((group, selector) => [...group.querySelectorAll(selector)].filter((element) => !element.closest('fieldset')).length, controls)
    expect(outside).toBe(0)
    expect(await page.locator('form').evaluate((element) => [...element.querySelectorAll<HTMLElement>('*')].filter((child) => child.tabIndex > 0).length)).toBe(0)
  }
})

test('page of a project shows two groups from 1728 px', async ({ page }) => {
  const [gatherings, own] = [page.getByRole('heading', { name: 'Gatherings', exact: true }), page.getByRole('heading', { level: 2, name: /^Shortlisted/ })]
  await show(page, projectPage, 1728)
  near((await boxOf(own)).top, (await boxOf(gatherings)).top, 'headings')
  expect((await boxOf(own)).left).toBeGreaterThan((await boxOf(gatherings)).right)
  const [alto, bass] = [await boxOf(page.getByRole('heading', { level: 3, name: /^Alto/ })), await boxOf(page.getByRole('heading', { level: 3, name: /^Bass/ }))]
  near(bass.top, alto.top, 'sections of the line-up')
  expect(bass.left).toBeGreaterThan(alto.right)
  await expect(page.getByRole('button', { name: /^Alto/ })).toHaveCount(0)
  const gatheringLink = page.getByRole('main').getByRole('link', { name: gathering.title, exact: true })
  const [title, counts] = [await boxOf(gatheringLink), await boxOf(groupOf(page, 'left').getByText(/41/).first())]
  const edit = await boxOf(page.getByRole('link', { name: `Edit ${gathering.title}` }))
  expect(counts.left).toBeGreaterThan(title.right)
  expect(edit.left).toBeGreaterThan(counts.right)
  expect(edit.right).toBeGreaterThan((await boxOf(groupOf(page, 'left'))).right - 32)
  const [ownSection, askedSection] = [await boxOf(page.locator('section[aria-labelledby=line-up-heading]')), await boxOf(page.locator('section[aria-labelledby=asked-heading]'))]
  near(ownSection.top, (await boxOf(page.locator('section[aria-labelledby=shortlist-heading]'))).bottom + 32, 'line-up')
  near(askedSection.top, ownSection.bottom + 32, 'asked members')
  await resize(page, 1727)
  expect((await boxOf(own)).top).toBeGreaterThan((await boxOf(gatherings)).bottom)
  near((await boxOf(page.getByRole('contentinfo').locator('> *').first())).width, 62 * 16, 'footer')
})

test('page of a project reaches beyond the frame to the right', async ({ page }) => {
  for (const [width, left, right] of [
    [1920, 592, 1808],
    [2560, 912, 2128],
  ] as const) {
    await show(page, projectPage, width)
    near((await boxOf(groupOf(page, 'left'))).left, left, `left edge at ${width} px`)
    for (const [what, locator] of [
      ['heading row', page.getByRole('link', { name: 'Edit project' })],
      ['right group', groupOf(page, 'right')],
      ['footer', page.getByRole('contentinfo').locator('> *').first()],
    ] as const) near((await boxOf(locator)).right, right, `${what} at ${width} px`)
    expect(await scrollsOnlyVertically(page)).toBe(true)
  }
})

test('project without content shows two groups', async ({ page }) => {
  await answer(page, 'projects/7/gatherings', { upcoming: [], pastAndCancelled: [] })
  await answer(page, 'projects/7/line-up', [])
  await answer(page, 'projects/7/asked', [])
  await show(page, projectPage, 1920)
  expect(await sideBySide(page)).toBe(true)
  await expect(groupOf(page, 'left').getByRole('heading', { name: 'Gatherings' })).toBeVisible()
  await expect(groupOf(page, 'right').getByRole('heading', { name: 'Shortlisted (0)' })).toBeVisible()
  await expect(groupOf(page, 'right').getByRole('link', { name: 'Shortlist members' })).toBeVisible()
  await expect(groupOf(page, 'right').getByRole('heading', { name: 'Line-up (0)' })).toBeVisible()
  await expect(groupOf(page, 'right').getByRole('link', { name: 'Set line-up' })).toBeVisible()
})

test('gatherings of a project stay in view while they fit the window', async ({ page }) => {
  await answer(page, 'projects/7/line-up', Array.from({ length: 200 }, (_, index) => ({ ...lineUp[0], memberId: 100 + index, lastName: `Member ${index}`, sectionId: 1 + (index % 2) })))
  await show(page, projectPage, 1920, 1080)
  const left = groupOf(page, 'left')
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(async () => Math.round((await boxOf(left)).top)).toBe(16)
  const { top, bottom } = await boxOf(left)
  await resize(page, 1920, Math.floor(bottom - top + 31))
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(async () => (await boxOf(left)).bottom).toBeLessThan(0)
  await resize(page, 1920, 1080)
  await expect.poll(async () => Math.round((await boxOf(left)).top)).toBe(16)
  await show(page, projectPage, 1280)
  await page.evaluate(() => window.scrollTo(0, 1000))
  await expect.poll(async () => (await boxOf(page.getByRole('heading', { name: 'Gatherings', exact: true }))).bottom).toBeLessThan(0)
})

const past = Array.from({ length: 30 }, (_, index) => ({ gathering: { ...inProject, id: 50 + index, cancelled: true }, counts: { ...totals, notified: 0 }, otherProjects: [] }))

test('pressed fold keeps its place when it makes the gatherings of a project too high', async ({ page }) => {
  await answer(page, 'projects/7/gatherings', { upcoming: [], pastAndCancelled: past })
  await answer(page, 'projects/7/line-up', Array.from({ length: 200 }, (_, index) => ({ ...lineUp[0], memberId: 100 + index, lastName: `Member ${index}`, sectionId: 1 + (index % 2) })))
  await show(page, projectPage, 1920, 1080)
  await page.evaluate(() => window.scrollTo(0, 600))
  const left = groupOf(page, 'left')
  await expect.poll(async () => Math.round((await boxOf(left)).top)).toBe(16)
  const fold = page.getByRole('button', { name: 'Past and cancelled (30)' })
  const before = await boxOf(fold)
  await fold.press('Enter')
  await expect(fold).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(async () => (await boxOf(left)).bottom).toBeGreaterThan(1080)
  await expect.poll(async () => Math.abs((await boxOf(fold)).top - before.top)).toBeLessThanOrEqual(1)
  await page.evaluate(() => window.scrollBy(0, 100))
  await expect.poll(async () => Math.round((await boxOf(fold)).top - before.top)).toBe(-100)
})

test('pressed fold keeps its place beside a line-up shorter than the gatherings of a project', async ({ page }) => {
  const upcoming = Array.from({ length: 4 }, (_, index) => ({ gathering: { ...inProject, id: 20 + index }, counts: { ...totals, notified: 0 }, otherProjects: [] }))
  await answer(page, 'projects/7/gatherings', { upcoming, pastAndCancelled: past })
  await answer(page, 'projects/7/line-up', [])
  await answer(page, 'projects/7/asked', [])
  await show(page, projectPage, 1920, 1080)
  const left = groupOf(page, 'left')
  const { top, bottom } = await boxOf(left)
  const right = await boxOf(groupOf(page, 'right'))
  expect(right.bottom - right.top).toBeLessThan(bottom - top)
  await resize(page, 1920, Math.ceil(bottom - top + 33))
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(async () => (await boxOf(left)).top).toBeLessThan(0)
  const fold = page.getByRole('button', { name: 'Past and cancelled (30)' })
  const before = await boxOf(fold)
  await fold.click()
  await expect(page.getByRole('main').getByRole('link', { name: gathering.title, exact: true })).toHaveCount(34)
  await untilNextFrame(page)
  near((await boxOf(fold)).top, before.top, 'pressed fold')
})

test('page does not scroll when the gatherings of a project become too high without a press', async ({ page }) => {
  await answer(page, 'projects/7/gatherings', { upcoming: [], pastAndCancelled: past })
  await answer(page, 'projects/7/line-up', Array.from({ length: 200 }, (_, index) => ({ ...lineUp[0], memberId: 100 + index, lastName: `Member ${index}`, sectionId: 1 + (index % 2) })))
  await show(page, projectPage, 1920, 1080)
  const left = groupOf(page, 'left')
  await page.getByRole('button', { name: 'Past and cancelled (30)' }).focus()
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(async () => Math.round((await boxOf(left)).top)).toBe(16)
  await left.evaluate((group) => {
    const addition = document.createElement('div')
    addition.style.height = '2000px'
    group.append(addition)
  })
  await untilNextFrame(page)
  expect(await page.evaluate(() => window.scrollY)).toBe(600)
  expect((await boxOf(left)).top).toBeLessThan(0)
})

test('overview of a gathering stays one column on a very wide screen', async ({ page }) => {
  await show(page, '/gatherings/5', 2560)
  await expect(page.getByRole('heading', { name: 'At this gathering' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Ada Member 0' })).toBeVisible()
  const cards = await Promise.all((await page.locator('main [data-slot=section]').all()).map(boxOf))
  expect(cards.length).toBeGreaterThan(2)
  for (const [index, card] of cards.slice(1).entries()) {
    near(card.left, cards[0]!.left, 'left edge')
    expect(card.top).toBeGreaterThanOrEqual(cards[index]!.bottom)
  }
  await expect(page.locator('[data-group]')).toHaveCount(0)
})
