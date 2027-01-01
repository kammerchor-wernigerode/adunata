/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '../support/fixtures.ts'
import { untilSettled } from '../support/settled.ts'
import { expectShapeKept } from './skeletonShape.ts'

test.use({ locale: 'en-US' })

const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  start: { date: '2027-03-12' },
  end: { date: '2027-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [] as number[],
  projects: [] as { id: number; name: string }[],
}
const sections = ['Soprano', 'Alto', 'Tenor', 'Bass'].map((name, index) => ({ id: index + 1, name }))
const statuses = ['accepted', 'accepted', 'pending', 'declined', 'tentative']
const rows = Array.from({ length: 20 }, (_, index) => ({
  invitationId: index + 1,
  firstName: 'Grace',
  lastName: `Hopper ${index + 1}`,
  sectionId: (index % 4) + 1,
  status: statuses[index % 5],
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: statuses[index % 5] === 'pending',
  notifiable: false,
  mail: 'sent',
  beds: { 1: 'need', 2: 'need', 6: 'offer', 7: 'offer' }[index],
}))
const overview = {
  rows,
  totals: { accepted: 8, tentative: 4, declined: 4, pending: 4, bedsNeeded: 3, bedsOffered: 5, cars: 2, freeSeats: 4, rides: 2 },
  sections,
  cancellationMails: 20,
  leftToInvite: 0,
}
const counts = { accepted: 8, tentative: 4, declined: 4, pending: 4, notified: 20 }
const withAllTexts = { ...gathering, lastDayToAnswer: '2027-03-01', description: 'Bring your own sheets.' }
const withLongTexts = {
  ...withAllTexts,
  title: 'Rehearsal weekend before the concerts of the spring',
  description: 'Bring your own sheets, a pencil and a stand. We rehearse in the large hall and eat together in the old refectory of the abbey.\n\nShoes that leave no marks are welcome.',
}
const viewports = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]

const listWith = (shown: typeof gathering) => ({ upcoming: [{ gathering: shown, counts }], past: [], projects: [] })

async function answerPage(page: Page, shown: typeof gathering = gathering): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: sections }))
  await page.route('**/api/settings', (route) => route.fulfill({ json: { settings: [], mailPasswordSet: true } }))
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: listWith(shown) }))
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: shown }))
  await page.route('**/api/gatherings/5/line-up', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/gatherings/5/overview', (route) => route.fulfill({ json: overview }))
}

async function hold(page: Page, data: string, json: unknown): Promise<() => void> {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(`**/api/${data}`, async (route) => {
    await released
    await route.fulfill({ json })
  })
  return release
}

const answered = (page: Page) => page.getByRole('heading', { level: 2, name: /^16 (of|von) 20 / })
const frame = (page: Page) => page.locator('[data-slot=skeleton-frame]')

async function rememberShape(page: Page): Promise<void> {
  await answerPage(page)
  await page.goto('/gatherings/5')
  await expect(answered(page)).toBeVisible()
}

async function violations(page: Page, rulesThatNeedTheTitle: string[] = []): Promise<string[]> {
  const results = await new AxeBuilder({ page }).disableRules(rulesThatNeedTheTitle).analyze()
  return results.violations.map(({ id, help }) => `${id}: ${help}`)
}

for (const viewport of viewports) {
  test.describe(`skeleton of the responses at ${viewport.width} px`, () => {
    test.use({ viewport })

    for (const [language, invitationsTitle] of [['en', 'Invitations'], ['de', 'Einladungen']] as const) {
      test.describe(`in the language ${language}`, () => {
        test.use({ locale: language })

        test('has its parts where the responses have them and the invitations below the window', async ({ page, context }) => {
          await rememberShape(page)
          const nextSession = await context.newPage()
          await answerPage(nextSession)
          const release = await hold(nextSession, 'gatherings/5/overview', overview)
          await nextSession.goto('/gatherings/5')
          await expect(frame(nextSession)).toHaveCount(3)
          await expect(frame(nextSession).locator('[data-part=actions]')).toBeVisible()
          await untilSettled(nextSession)
          const invitations = await nextSession.getByRole('heading', { name: invitationsTitle }).boundingBox()
          expect(invitations!.y).toBeGreaterThan(viewport.height)
          await expectShapeKept(nextSession, { frame: frame(nextSession).first(), release, content: answered(nextSession) })
        })
      })
    }

    test('stands still with a word that covers and moves no bar when motion is reduced', async ({ page }) => {
      await rememberShape(page)
      await hold(page, 'gatherings/5/overview', overview)
      await page.reload()
      await expect(frame(page)).toHaveCount(3)
      await untilSettled(page)
      const word = page.locator('[data-slot=skeleton-word]').first()
      await expect(word).toBeVisible()
      const state = await word.evaluate((element) => {
        const bars = [...document.querySelectorAll('[data-slot=skeleton]')]
        const boxes = () => JSON.stringify(bars.map((bar) => bar.getBoundingClientRect()))
        const box = element.getBoundingClientRect()
        const covered = bars.filter((bar) => {
          const { left, right, top, bottom } = bar.getBoundingClientRect()
          return left < box.right && right > box.left && top < box.bottom && bottom > box.top
        })
        const surrounding = element.parentElement!.getBoundingClientRect()
        const withWord = boxes()
        ;(element as HTMLElement).style.display = 'none'
        return {
          covered: covered.length,
          moved: boxes() !== withWord,
          animations: bars.flatMap((bar) => bar.getAnimations()).length,
          atUpperRight: surrounding.right - box.right < 16 && box.top - surrounding.top < 16,
        }
      })
      expect(state).toEqual({ covered: 0, moved: false, animations: 0, atUpperRight: true })
    })
  })
}

for (const viewport of viewports) {
  test.describe(`skeleton of the page at ${viewport.width} px`, () => {
    test.use({ viewport })

    for (const [texts, shown] of [['a deadline and texts of several lines', withLongTexts], ['neither a deadline nor a description', gathering]] as const) {
      test(`has the lines of a gathering from the list with ${texts}`, async ({ page, context }) => {
        await rememberShape(page)
        const nextSession = await context.newPage()
        await answerPage(nextSession, shown)
        const release = await hold(nextSession, 'gatherings/5', shown)
        await nextSession.goto('/gatherings')
        await nextSession.getByRole('link', { name: shown.title, exact: true }).click()
        await expectShapeKept(nextSession, { frame: frame(nextSession), release, content: answered(nextSession) })
      })
    }

    test('starts at the top after a press far down in the list', async ({ page }) => {
      await answerPage(page)
      const earlier = Array.from({ length: 30 }, (_, index) => ({ gathering: { ...gathering, id: 100 + index, title: `Rehearsal ${index}`, start: { date: '2027-02-01' }, end: { date: '2027-02-01' } }, counts }))
      await page.route('**/api/gatherings', (route) => route.fulfill({ json: { upcoming: [...earlier, { gathering, counts }], past: [], projects: [] } }))
      const release = await hold(page, 'gatherings/5', storedGathering)
      await page.goto('/gatherings')
      const link = page.getByRole('link', { name: gathering.title, exact: true })
      await link.scrollIntoViewIfNeeded()
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(viewport.height)
      await link.click()
      await expect(frame(page)).toBeVisible()
      await expect(page.locator('#main-content')).toBeFocused()
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      release()
      await expect(page.getByRole('heading', { level: 1, name: gathering.title })).toBeFocused()
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    })

    test('leaves out on a direct visit what only the answer tells', async ({ page, context }) => {
      await rememberShape(page)
      const nextSession = await context.newPage()
      await answerPage(nextSession, withAllTexts)
      const releases = [await hold(nextSession, 'gatherings/5', withAllTexts), await hold(nextSession, 'gatherings', listWith(withAllTexts))]
      await nextSession.goto('/gatherings/5')
      await expectShapeKept(nextSession, {
        frame: frame(nextSession),
        release: () => releases.forEach((release) => release()),
        content: answered(nextSession),
        comesWithAnswer: ['edit', 'deadline', 'description', 'actions'],
      })
    })
  })
}

const sommer = { id: 7, name: 'Sommer', firstDay: '2027-03-12', lastDay: '2027-03-14', gatheringCount: 1, past: false, activeLineUpCount: 0 }
const inSommer = { ...gathering, projectIds: [7], projects: [{ id: 7, name: 'Sommer' }] }
const listInProject = { ...listWith(inSommer), projects: [sommer] }

for (const viewport of viewports) {
  test.describe(`skeleton of the gathering list at ${viewport.width} px`, () => {
    test.use({ viewport })

    for (const [situation, list] of [['without projects', listWith(gathering)], ['in order by project', listInProject]] as const) {
      test(`has its parts where the list has them ${situation}`, async ({ page, context }) => {
        await answerPage(page)
        await page.route('**/api/gatherings', (route) => route.fulfill({ json: list }))
        await page.goto('/gatherings')
        await expect(page.getByRole('link', { name: gathering.title, exact: true })).toBeVisible()
        const nextSession = await context.newPage()
        await answerPage(nextSession)
        const release = await hold(nextSession, 'gatherings', list)
        await nextSession.goto('/gatherings')
        await expectShapeKept(nextSession, { frame: frame(nextSession), release, content: nextSession.getByRole('link', { name: gathering.title, exact: true }) })
      })
    }
  })
}

const storedGathering = { ...gathering, places: [], placesProbable: false, daysProbable: false, description: null }

for (const viewport of viewports) {
  test.describe(`skeleton of the form of a gathering at ${viewport.width} px`, () => {
    test.use({ viewport })

    for (const { situation, projects } of [
      { situation: 'without projects', projects: [] },
      { situation: 'with projects', projects: [sommer, { ...sommer, id: 8, name: 'Winter' }] },
    ]) {
      const answerForm = async (page: Page) => {
        await answerPage(page)
        await page.route('**/api/gatherings', (route) => route.fulfill({ json: { ...listWith(gathering), projects } }))
        await page.route('**/api/gatherings/5/counts', (route) => route.fulfill({ json: counts }))
        await page.route('**/api/projects', (route) => route.fulfill({ json: projects }))
        await page.goto('/gatherings')
        await expect(page.getByRole('link', { name: gathering.title, exact: true })).toBeVisible()
      }

      test(`has its parts where a new gathering has them ${situation}`, async ({ page }) => {
        await answerForm(page)
        const release = await hold(page, 'projects', projects)
        await page.goto('/gatherings/new')
        await expectShapeKept(page, { frame: frame(page), release, content: page.getByLabel('Title') })
      })

      test(`has its parts where a stored gathering has them ${situation}`, async ({ page }) => {
        await answerForm(page)
        const release = await hold(page, 'gatherings/5', storedGathering)
        await page.goto('/gatherings/5/edit')
        await expectShapeKept(page, { frame: frame(page), release, content: page.getByLabel('Title'), comesWithAnswer: ['day-strip'] })
      })
    }

    for (const { situation, cancelled, projectIds } of [
      { situation: 'with times and a deadline', cancelled: false, projectIds: [7] },
      { situation: 'that is cancelled and lies in no project', cancelled: true, projectIds: [] },
    ]) {
      test(`has its parts where a gathering ${situation} has them while only the time zone is missing`, async ({ page }) => {
        const at = (day: string) => ({ dateTime: `${day}T18:00:00+01:00`, timeZone: 'Europe/Berlin' })
        const timed = { ...storedGathering, start: at('2027-03-12'), end: at('2027-03-14'), responseDeadlineDays: 7, lastDayToAnswer: '2027-03-05', cancelled, projectIds, projects: projectIds.map((id) => ({ id, name: 'Sommer' })) }
        await answerPage(page)
        await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: timed }))
        await page.route('**/api/gatherings/5/counts', (route) => route.fulfill({ json: counts }))
        await page.route('**/api/projects', (route) => route.fulfill({ json: [sommer, { ...sommer, id: 8, name: 'Winter' }] }))
        await page.goto('/projects')
        await page.evaluate(() => localStorage.setItem('adunata.skeleton-shape', JSON.stringify({ sections: 0, projects: true, lineUp: 0 })))
        const release = await hold(page, 'settings', { settings: [{ key: 'localization.time-zone', value: 'Europe/Berlin', source: 'default' }], mailPasswordSet: true })
        await page.goto('/gatherings/5/edit')
        await expect(page.getByRole('heading', { level: 1, name: 'Edit Rehearsal weekend' })).toBeVisible()
        await expectShapeKept(page, { frame: frame(page), release, content: page.getByLabel('Title') })
      })
    }
  })
}

for (const viewport of viewports) {
  test(`skeleton of an invitation has its parts where the page has them at ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await answerPage(page, inSommer)
    const release = await hold(page, 'gatherings/5/overview', { ...overview, rows: [{ ...rows[2], firstName: 'Clara', lastName: 'Grün' }] })
    await page.goto('/gatherings/5/invitations/3')
    await expectShapeKept(page, { frame: frame(page), release, content: page.getByRole('radio', { name: 'Yes' }) })
  })
}

test('skeleton shows a bar for the times while the time zone of the instance is unknown', async ({ page }) => {
  const at = (day: string) => ({ dateTime: `${day}T18:00:00+01:00`, timeZone: 'Europe/Berlin' })
  const timed = { ...gathering, start: at('2027-03-12'), end: at('2027-03-14') }
  await answerPage(page)
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: { upcoming: [{ gathering: timed, counts }], past: [], projects: [] } }))
  await hold(page, 'gatherings/5', timed)
  await hold(page, 'settings', { settings: [], mailPasswordSet: true })
  await page.goto('/gatherings/5')
  const bar = frame(page).locator('[data-part=times] [data-slot=skeleton]').first()
  await expect(bar).toBeAttached()
  expect(await bar.evaluate((element) => element.getBoundingClientRect().width)).toBeGreaterThan(0)
})

test('skeleton that appears later pulses together with the first one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await answerPage(page)
  const releaseGathering = await hold(page, 'gatherings/5', storedGathering)
  await hold(page, 'gatherings/5/overview', overview)
  await page.goto('/gatherings/5')
  await expect(frame(page)).toHaveCount(1)
  releaseGathering()
  await expect(frame(page)).toHaveCount(3)
  const pulse = await page.evaluate(() => {
    const bars = [...document.querySelectorAll('[data-slot=skeleton]')].filter((bar) => bar.checkVisibility())
    const starts = new Set(bars.map((bar) => bar.getAnimations()[0]?.startTime))
    const timings = bars.map((bar) => bar.getAnimations()[0]?.effect?.getComputedTiming().duration)
    return { starts: starts.size, durations: [...new Set(timings)], opacities: new Set(bars.map((bar) => getComputedStyle(bar).opacity)).size }
  })
  expect(pulse).toEqual({ starts: 1, durations: [1800], opacities: 1 })
  await expect(page.locator('[data-slot=skeleton-word]').first()).toBeHidden()
})

test('bars that a change of the width brings up pulse together with the others', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await rememberShape(page)
  await hold(page, 'gatherings/5/overview', overview)
  await page.reload()
  await expect(frame(page)).toHaveCount(3)
  const shown = () => page.evaluate(() => [...document.querySelectorAll('[data-slot=skeleton]')].filter((bar) => bar.checkVisibility()).length)
  const narrow = await shown()
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect.poll(shown).not.toBe(narrow)
  const starts = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[data-slot=skeleton]')].filter((bar) => bar.checkVisibility()).map((bar) => bar.getAnimations()[0]?.startTime))])
  await expect.poll(starts).toEqual([0])
})

test('bars of a skeleton have the system colour under forced colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await answerPage(page)
  await hold(page, 'gatherings/5/overview', overview)
  await page.goto('/gatherings/5')
  await expect(frame(page)).toHaveCount(3)
  const colours = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.cssText = 'forced-color-adjust: none; background: GrayText'
    const grayText = getComputedStyle(probe).backgroundColor
    return [...document.querySelectorAll('[data-slot=skeleton]')].map((bar) => getComputedStyle(bar).backgroundColor === grayText)
  })
  expect(new Set(colours)).toEqual(new Set([true]))
})

for (const { name, path, held } of [
  { name: 'form of a stored gathering', path: '/gatherings/5/edit', held: 'gatherings/5/counts' },
  { name: 'page of an invitation', path: '/gatherings/5/invitations/3', held: 'gatherings/5/overview' },
]) {
  test(`word about the loading covers no bar in the skeleton of the ${name} at 390 px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await answerPage(page)
    await page.route('**/api/projects', (route) => route.fulfill({ json: [] }))
    await hold(page, held, null)
    await page.goto(path)
    const word = page.locator('[data-slot=skeleton-word]')
    await expect(word).toBeVisible()
    const covered = await word.evaluate((element) => {
      const box = element.getBoundingClientRect()
      return [...document.querySelectorAll('[data-slot=skeleton]')].filter((bar) => {
        const { left, right, top, bottom } = bar.getBoundingClientRect()
        return left < box.right && right > box.left && top < box.bottom && bottom > box.top
      }).length
    })
    expect(covered).toBe(0)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const { name, path, held, titleIsMissing } of [
    { name: 'gathering list', path: '/gatherings', held: 'gatherings', titleIsMissing: false },
    { name: 'form of a new gathering', path: '/gatherings/new', held: 'projects', titleIsMissing: false },
    { name: 'form of a stored gathering', path: '/gatherings/5/edit', held: 'gatherings/5/counts', titleIsMissing: true },
    { name: 'page of an invitation', path: '/gatherings/5/invitations/3', held: 'gatherings/5/overview', titleIsMissing: true },
  ]) {
    test(`skeleton of the ${name} has no axe violation in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await answerPage(page)
      await page.route('**/api/projects', (route) => route.fulfill({ json: [] }))
      await hold(page, held, null)
      await page.goto(path)
      await expect(frame(page)).toBeVisible()
      expect(await violations(page, titleIsMissing ? ['page-has-heading-one'] : [])).toEqual([])
    })
  }

  test(`skeletons and two failures have no axe violation in the ${colorScheme} scheme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await answerPage(page)
    const release = await hold(page, 'gatherings/5/overview', overview)
    await page.goto('/gatherings/5')
    await expect(frame(page)).toHaveCount(3)
    expect(await violations(page)).toEqual([])
    release()
    await page.route('**/api/gatherings/5/overview', (route) => route.fulfill({ status: 500, body: '' }))
    await page.reload()
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(2)
    expect(await violations(page)).toEqual([])
  })
}

const invitation = {
  firstName: 'Grace',
  gathering: { title: gathering.title, places: gathering.places, placesProbable: false, daysProbable: false, description: null as string | null, start: gathering.start, end: gathering.end, lastDayToAnswer: null, projectNames: [] },
  state: 'open',
  response: null,
  attendees: null as { coming: { name: string; status: string }[]; declined: number; pending: number } | null,
  calendar: false,
  instanceTimeZone: 'Europe/Berlin',
}
const invitationWithAllParts = {
  ...invitation,
  gathering: { ...invitation.gathering, description: 'Bring your own sheets.' },
  attendees: { coming: [{ name: 'Ada Lovelace', status: 'accepted' }], declined: 1, pending: 2 },
  calendar: true,
}
const project = {
  name: 'Concerts of the spring',
  description: null,
  firstName: 'Grace',
  inLineUp: false,
  instanceTimeZone: 'Europe/Berlin',
  gatherings: [{ ...invitation.gathering, id: 1, state: 'open', otherProjects: [], response: null, attendees: null, calendar: false }],
}

for (const viewport of viewports) {
  test.describe(`skeletons of the pages behind a link at ${viewport.width} px`, () => {
    test.use({ viewport })

    test('response page keeps the place of question and answers for a gathering without further lines', async ({ page }) => {
      const release = await hold(page, 'invitation', invitation)
      await page.goto('/invitation#secret')
      await expectShapeKept(page, { frame: frame(page), release, content: page.getByRole('heading', { name: 'Are you coming, Grace?' }) })
    })

    test('response page keeps the lines of the gathering when a description, a calendar and attendees arrive', async ({ page }) => {
      const release = await hold(page, 'invitation', invitationWithAllParts)
      await page.goto('/invitation#secret')
      await expectShapeKept(page, { frame: frame(page), release, content: page.getByRole('heading', { name: 'Who is coming' }), comesWithAnswer: ['description'] })
    })

    test('page of a project keeps the place of title and span', async ({ page }) => {
      const release = await hold(page, 'project', project)
      await page.goto('/project#secret')
      const spanBar = frame(page).locator('[data-part=title] > *').nth(1)
      await expect(spanBar).toBeVisible()
      await untilSettled(page)
      const before = await spanBar.boundingBox()
      await expectShapeKept(page, { frame: frame(page), release, content: page.getByRole('heading', { name: project.name }), comesWithAnswer: ['greeting'] })
      const after = await page.getByText(/, 1 gathering$/).boundingBox()
      expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1)
    })
  })
}
