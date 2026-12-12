// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListProjectsMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, ListedGathering, ResponseCounts } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)
const noCounts: ResponseCounts = { accepted: 0, tentative: 0, declined: 0, pending: 0 }

function listed(gathering: Gathering, counts: ResponseCounts = noCounts): ListedGathering {
  return { gathering, counts }
}

function listing(upcoming: Gathering[], past: Gathering[]) {
  return getListGatheringsMockHandler({ upcoming: upcoming.map((gathering) => listed(gathering)), past: past.map((gathering) => listed(gathering)) })
}

beforeEach(() => {
  localStorage.clear()
})

const march: Gathering = {
  id: 1,
  title: 'Rehearsal weekend in March',
  places: ['Drübeck Abbey'],
  description: null,
  firstDay: '2027-03-12',
  lastDay: '2027-03-14',
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
  invited: false,
}
const april: Gathering = { ...march, id: 2, title: 'Concert in April', firstDay: '2027-04-30', lastDay: '2027-05-02' }
const autumn: Gathering = { ...march, id: 3, title: 'Autumn camp', firstDay: '2026-10-01', lastDay: '2026-10-04', begun: true, ended: true }
const spring2026: Gathering = { ...march, id: 11, title: 'Spring concert', firstDay: '2026-04-18', lastDay: '2026-04-19', begun: true, ended: true }
const newYear: Gathering = { ...march, id: 12, title: 'New Year retreat', firstDay: '2025-12-30', lastDay: '2026-01-02', begun: true, ended: true }
const summer2025: Gathering = { ...march, id: 13, title: 'Summer tour', firstDay: '2025-07-04', lastDay: '2025-07-06', cancelled: true, begun: true, ended: true }
const autumn2024: Gathering = { ...march, id: 14, title: 'Autumn camp 2024', firstDay: '2024-10-03', lastDay: '2024-10-06', begun: true, ended: true }
const pastYears = [spring2026, newYear, summer2025, autumn2024]
const pastWithoutCurrentYear = [newYear, summer2025, autumn2024]
const emptyOverview = { rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [] }

/** Asserts that the page action follows the main heading outside of it, before any other control. */
function expectPageAction(heading: HTMLElement, action: HTMLElement) {
  expect(heading.contains(action)).toBe(false)
  expect(heading.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.getByRole('main').querySelector('a, button, input')).toBe(action)
}

function signedIn() {
  server.use(
    getLegalLinksMockHandler({}),
    getListProjectsMockHandler([]),
    getCurrentSessionMockHandler({
      id: 9,
      firstName: 'Ada',
      lastName: 'Lovelace',
      mail: 'ada@example.org',
      language: 'en',
      active: true,
      organizer: true,
    }),
  )
}

describe('gathering list', () => {
  it('shows upcoming gatherings first ordered by first day and past ones separately', async () => {
    signedIn()
    server.use(listing([march, april], [autumn]))
    const { container } = renderApp('/gatherings')
    const upcoming = (await screen.findByRole('heading', { level: 2, name: 'Upcoming' })).closest('section')!
    const past = screen.getByRole('heading', { level: 2, name: 'Past' }).closest('section')!
    expect(within(upcoming).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Rehearsal weekend in March',
      'Concert in April',
    ])
    expect(within(past).getAllByRole('link').map((link) => link.textContent)).toEqual(['Autumn camp'])
    const first = within(upcoming).getByRole('link', { name: 'Rehearsal weekend in March' }).closest('li')!
    expect(within(first).getByRole('img', { name: 'March 12 to 14' }).textContent).toBe('Mar12–14')
    expect(within(first).getByText('Drübeck Abbey')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('offers to create a project and then a gathering in the page header', async () => {
    signedIn()
    server.use(listing([march], []))
    renderApp('/gatherings')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    const project = screen.getByRole('link', { name: 'Create project' })
    const create = screen.getByRole('link', { name: 'Create gathering' })
    expectPageAction(heading, project)
    expect(project.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(create.getAttribute('href')).toBe('/gatherings/new')
    await waitFor(() => expect(document.title).toMatch(/^Gatherings · /))
  })
})

/** Renders the gathering list with the given past gatherings and returns its section "Past". */
async function renderPast(past: Gathering[]) {
  signedIn()
  server.use(listing([], past))
  const rendered = renderApp('/gatherings')
  const section = (await screen.findByRole('heading', { level: 2, name: 'Past' })).closest('section')!
  return { ...rendered, section }
}

function yearTrigger(section: HTMLElement, year: string) {
  return within(section).getByRole('button', { name: new RegExp(`^${year} `) })
}

function openYears(section: HTMLElement) {
  return within(section)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-expanded') === 'true')
    .map((button) => button.textContent.slice(0, 4))
}

function shownTitles(section: HTMLElement) {
  return within(section).queryAllByRole('link').map((link) => link.textContent)
}

describe('past gatherings by year', () => {
  it('shows the years latest first with their number of gatherings', async () => {
    const { container, section } = await renderPast(pastYears)
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      '2026 1 gathering',
      '2025 2 gatherings',
      '2024 1 gathering',
    ])
    expect(await violations(container)).toEqual([])
  })

  it('opens only the latest year on a first visit', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    expect(openYears(section)).toEqual(['2025'])
    expect(yearTrigger(section, '2024').getAttribute('aria-expanded')).toBe('false')
    expect(shownTitles(section)).toEqual(['New Year retreat', 'Summer tour'])
  })

  it('opens several years at once', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    await userEvent.click(yearTrigger(section, '2024'))
    expect(openYears(section)).toEqual(['2025', '2024'])
    expect(shownTitles(section)).toEqual(['New Year retreat', 'Summer tour', 'Autumn camp 2024'])
  })

  it('hides the gatherings of a closed year but keeps its count', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    await userEvent.click(yearTrigger(section, '2025'))
    expect(yearTrigger(section, '2025').getAttribute('aria-expanded')).toBe('false')
    expect(yearTrigger(section, '2025').textContent).toBe('2025 2 gatherings')
    expect(shownTitles(section)).toEqual([])
  })

  it('remembers the years the organizer opened or closed', async () => {
    const first = await renderPast(pastWithoutCurrentYear)
    await userEvent.click(yearTrigger(first.section, '2025'))
    await userEvent.click(yearTrigger(first.section, '2024'))
    first.unmount()
    const { section } = await renderPast(pastWithoutCurrentYear)
    expect(openYears(section)).toEqual(['2024'])
    expect(shownTitles(section)).toEqual(['Autumn camp 2024'])
  })

  it('opens a new latest year next to the remembered ones', async () => {
    localStorage.setItem('adunata.past-years', JSON.stringify({ 2025: false, 2024: true }))
    const { section } = await renderPast(pastYears)
    expect(openYears(section)).toEqual(['2026', '2024'])
  })

  it('treats an unreadable entry as no choice', async () => {
    localStorage.setItem('adunata.past-years', 'not json')
    const { section } = await renderPast(pastYears)
    expect(openYears(section)).toEqual(['2026'])
  })

  it('lists a gathering over New Year in the year of its first day', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    const year2025 = yearTrigger(section, '2025').closest('[data-slot="collapsible"]') as HTMLElement
    expect(within(year2025).getByRole('link', { name: 'New Year retreat' })).toBeTruthy()
  })

  it('shows the label and the members told of a cancelled gathering in a year', async () => {
    signedIn()
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [listed(newYear), listed(summer2025, { ...noCounts, accepted: 2, pending: 1 })] }))
    renderApp('/gatherings')
    const row = (await screen.findByRole('link', { name: 'Summer tour' })).closest('li')!
    expect(within(row).getByText('Cancelled').className).toContain('border-dashed')
    expect(within(row).getByText('3 invitees were told of the cancellation.')).toBeTruthy()
    expect(row.querySelector('[data-slot="tally-bar"]')).toBeNull()
    expect(deutsch('gatherings-cancelled-invitees', { count: 3 })).toBe('3 Eingeladene haben eine Absage bekommen.')
  })

  it('shows no year without past gatherings', async () => {
    const { section } = await renderPast([])
    expect(within(section).queryAllByRole('heading', { level: 3 })).toEqual([])
    expect(within(section).getByText('None yet.')).toBeTruthy()
  })
})

/** Opens the calendar of a day field and picks a day of the month it shows. Days 18 to 20 never appear twice in one month view. */
async function pickDay(label: string, dayOfMonth: string) {
  await userEvent.click(screen.getByLabelText(label))
  const grid = await screen.findByRole('grid', { name: label })
  await userEvent.click(within(grid).getByText(dayOfMonth))
  await userEvent.keyboard('{Escape}')
}

/** The days of the month a calendar shows that the organizer can choose, by their accessible names. */
function enabledDays(grid: HTMLElement) {
  return within(grid)
    .getAllByRole('button')
    .filter((day) => !day.hasAttribute('disabled'))
    .map((day) => day.getAttribute('aria-label') ?? '')
}

/** Answers each create with the stored gathering under the next id and lists every stored one as upcoming. */
function storing() {
  const stored: Gathering[] = []
  server.use(
    http.post('*/api/gatherings', async ({ request }) => {
      const input = (await request.json()) as Omit<Gathering, 'id' | 'cancelled' | 'ended'>
      const gathering = { ...input, id: 20 + stored.length, cancelled: false, ended: false, projects: [], invited: false }
      stored.push(gathering)
      return HttpResponse.json(gathering, { status: 201 })
    }),
    http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: stored.map((gathering) => listed(gathering)), past: [] })),
  )
  return stored
}

/** The text input of the field of the places. */
function placesInput() {
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Places' })
}

/** The line that names the gathering stored with save and add another. It comes before the announcements of the places. */
function savedLine() {
  return screen.getAllByRole('status')[0]!
}

async function fillNew() {
  await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
  await userEvent.type(placesInput(), 'Wernigerode')
  await userEvent.type(screen.getByLabelText('Description'), 'We rehearse.')
  await pickDay('First day', '12')
  await pickDay('Last day', '14')
}

describe('gathering form', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 2, 10, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('offers save and add another only for a new gathering', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    const save = screen.getByRole('button', { name: 'Save' })
    const next = screen.getByRole('button', { name: 'Save & add another' })
    expect(save.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('offers no save and add another when changing a gathering', async () => {
    signedIn()
    server.use(getGetGatheringMockHandler(march))
    renderApp('/gatherings/1/edit')
    expect(await screen.findByRole('button', { name: 'Save' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Save & add another' })).toBeNull()
  })

  it('stores a gathering and keeps the form open for the next one', async () => {
    signedIn()
    storing()
    const { container } = renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    const line = savedLine()
    expect(line.textContent.replace(/\s/g, ' ')).toBe('Rehearsal weekend, Fri, March 12 – Sun, March 14, 2027 saved.')
    expect(within(line).getByRole('link', { name: 'Rehearsal weekend' }).getAttribute('href')).toBe('/gatherings/20')
    const alert = line.querySelector('[data-slot="alert"]')!
    expect(alert.getAttribute('data-variant')).toBe('success')
    expect(alert.getAttribute('role')).toBeNull()
    expect(line.compareDocumentPosition(screen.getByLabelText('Title')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const title = screen.getByLabelText('Title')
    expect((title as HTMLInputElement).value).toBe('Rehearsal weekend')
    expect(screen.getByRole('button', { name: 'Change Wernigerode' })).toBeTruthy()
    expect(placesInput().value).toBe('')
    expect(screen.getByLabelText<HTMLInputElement>('Description').value).toBe('We rehearse.')
    expect(screen.getByLabelText('First day').textContent).not.toMatch(/2027/)
    expect(screen.getByLabelText('Last day').textContent).not.toMatch(/2027/)
    await waitFor(() => expect(document.activeElement).toBe(title))
    expect(await violations(container)).toEqual([])
  })

  it('names only the latest stored gathering', async () => {
    signedIn()
    storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    await pickDay('First day', '19')
    await pickDay('Last day', '21')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(savedLine().textContent.replace(/\s/g, ' ')).toBe('Rehearsal weekend, Fri, March 19 – Sun, March 21, 2027 saved.'))
    expect(screen.getAllByRole('status')).toHaveLength(2)
  })

  it('removes the line when the next save is refused', async () => {
    signedIn()
    storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    server.use(
      http.post('*/api/gatherings', () =>
        HttpResponse.json({ errors: [{ field: 'firstDay', code: 'firstDayInPast' }] }, { status: 422 }),
      ),
    )
    await pickDay('First day', '18')
    await pickDay('Last day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    const firstDay = screen.getByLabelText('First day')
    await waitFor(() => expect(firstDay.getAttribute('aria-invalid')).toBe('true'))
    expect(savedLine().textContent).toBe('')
    expect(document.activeElement).toBe(firstDay)
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Rehearsal weekend')
    expect(firstDay.textContent).toBe('Thu, March 18, 2027')
    expect(screen.getByLabelText('Last day').textContent).toBe('Sat, March 20, 2027')
  })

  it('stores the gathering and opens its page on Enter', async () => {
    signedIn()
    storing()
    server.use(
      getGetGatheringMockHandler({ ...march, id: 20, title: 'Rehearsal weekend' }),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
      getOverviewMockHandler(emptyOverview),
    )
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.type(screen.getByLabelText('Title'), '{Enter}')
    expect(await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
  })

  it('disables both buttons while a save runs', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.post('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return HttpResponse.json({ ...march, id: 20 }, { status: 201 })
      }),
    )
    renderApp('/gatherings/new')
    await fillNew()
    const save = screen.getByRole('button', { name: 'Save' })
    const next = screen.getByRole('button', { name: 'Save & add another' })
    await userEvent.click(next)
    await waitFor(() => expect(next.hasAttribute('disabled')).toBe(true))
    expect(save.hasAttribute('disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(next.hasAttribute('disabled')).toBe(false))
    expect(save.hasAttribute('disabled')).toBe(false)
  })

  it('locks every field and button while a save runs', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.post('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return HttpResponse.json({ errors: [] }, { status: 422 })
      }),
    )
    renderApp('/gatherings/new')
    await fillNew()
    const save = screen.getByRole('button', { name: 'Save' })
    await userEvent.click(save)
    await waitFor(() => expect(save.matches(':disabled')).toBe(true))
    for (const control of save.closest('form')!.querySelectorAll('input, textarea, button')) expect(control.matches(':disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(save.matches(':disabled')).toBe(false))
  })

  it('shows a failed save as an error alert in a region that was there before', async () => {
    signedIn()
    server.use(http.post('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    await fillNew()
    const save = screen.getByRole('button', { name: 'Save' })
    const region = save.closest('form')!.querySelector('[role="alert"]:not([data-slot])') as HTMLElement
    expect(region.textContent).toBe('')
    await userEvent.click(save)
    const alert = await within(region).findByText('Something went wrong. Try again.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
  })

  it('shows no day strip until both days are chosen', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    expect(screen.queryByRole('img')).toBeNull()
    await pickDay('First day', '12')
    expect(screen.queryByRole('img')).toBeNull()
    await pickDay('Last day', '14')
    const strip = screen.getByRole('img')
    expect(strip.querySelectorAll('[data-slot="day"]')).toHaveLength(3)
    expect(strip.textContent).toBe('Fri12Sat13Sun14')
    expect(screen.getByLabelText('Last day').compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the first day, the length and the last day of 14 days', async () => {
    signedIn()
    server.use(getGetGatheringMockHandler({ ...march, firstDay: '2027-03-12', lastDay: '2027-03-25' }))
    renderApp('/gatherings/1/edit')
    const strip = await screen.findByRole('img')
    expect(strip.querySelector('[data-slot="length"]')?.textContent).toBe('14 days')
    expect(screen.queryByText(/Drübeck Abbey,/)).toBeNull()
  })

  it('asks for the deadline and names the last day to answer from the form', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    expect(screen.getByText('How long before the first day does the deadline end?')).toBeTruthy()
    expect(screen.getByText('Leave it empty for no deadline.')).toBeTruthy()
    await pickDay('First day', '14')
    expect(screen.queryByText(/After that, members/)).toBeNull()
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '7')
    expect(screen.getByText(/After that, members/).textContent).toBe('Last day to answer: Sat, March 6, 2027. After that, members can only decline.')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sat, March 6, 2027')
    expect(deutsch('gathering-deadline-question')).toBe('Wie lange vor dem ersten Tag endet die Frist?')
    expect(deutsch('gathering-deadline-hint')).toBe('Leer heißt keine Frist.')
    expect(deutsch('gathering-deadline-sentence', { day: 'Sa., 6. März 2027' })).toBe(
      'Letzter Tag für Antworten: Sa., 6. März 2027. Danach können Mitglieder nur noch absagen.',
    )
  })

  it('lists the gathering stored with save and add another', async () => {
    signedIn()
    storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    const upcoming = (await screen.findByRole('heading', { level: 2, name: 'Upcoming' })).closest('section')!
    expect(within(upcoming).getByRole('link', { name: 'Rehearsal weekend' })).toBeTruthy()
  })

  it('marks a last day before the first day', async () => {
    signedIn()
    server.use(
      http.post('*/api/gatherings', () =>
        HttpResponse.json({ errors: [{ field: 'lastDay', code: 'beforeFirstDay' }] }, { status: 422 }),
      ),
    )
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await userEvent.type(placesInput(), 'Drübeck Abbey')
    await pickDay('Last day', '18')
    await pickDay('First day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const lastDay = screen.getByLabelText('Last day')
    await waitFor(() => expect(lastDay.getAttribute('aria-invalid')).toBe('true'))
    expect(document.activeElement).toBe(lastDay)
    expect(document.getElementById(lastDay.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'The last day cannot lie before the first day.',
    )
    expect(await violations(container)).toEqual([])
  })

  it('marks a first day in the past', async () => {
    signedIn()
    server.use(
      http.post('*/api/gatherings', () =>
        HttpResponse.json({ errors: [{ field: 'firstDay', code: 'firstDayInPast' }] }, { status: 422 }),
      ),
    )
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await userEvent.type(placesInput(), 'Drübeck Abbey')
    await pickDay('First day', '18')
    await pickDay('Last day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const firstDay = screen.getByLabelText('First day')
    await waitFor(() => expect(firstDay.getAttribute('aria-invalid')).toBe('true'))
    expect(document.activeElement).toBe(firstDay)
    expect(document.getElementById(firstDay.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'The first day cannot lie in the past.',
    )
    expect(await violations(container)).toEqual([])
  })

  it('offers no first day before today', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await userEvent.click(await screen.findByLabelText('First day'))
    const enabled = enabledDays(await screen.findByRole('grid', { name: 'First day' }))
    expect(enabled[0]).toMatch(/March 10th, 2027/)
    expect(enabled.some((day) => /March 9th, 2027/.test(day))).toBe(false)
  })

  it('keeps the stored past first day of a running gathering', async () => {
    signedIn()
    server.use(getGetGatheringMockHandler({ ...march, firstDay: '2027-03-08', lastDay: '2027-03-12' }))
    const { container } = renderApp('/gatherings/1/edit')
    const firstDay = await screen.findByLabelText('First day')
    expect(await violations(container)).toEqual([])
    await userEvent.click(firstDay)
    const enabled = enabledDays(await screen.findByRole('grid', { name: 'First day' }))
    expect(enabled.slice(0, 2).map((day) => /March (\d+)th/.exec(day)?.[1])).toEqual(['8', '10'])
  })

  it('offers no last day before the first day', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '12')
    await userEvent.click(screen.getByLabelText('Last day'))
    const enabled = enabledDays(await screen.findByRole('grid', { name: 'Last day' }))
    expect(enabled[0]).toMatch(/March 12th, 2027/)
    expect(enabled.some((day) => /March 11th, 2027/.test(day))).toBe(false)
  })

  it('moves the last day along with the first day', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '12')
    await pickDay('Last day', '14')
    await pickDay('First day', '15')
    expect(screen.getByLabelText('Last day').textContent).toBe('Wed, March 17, 2027')
  })

  it('moves no last day while the first day is empty', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('Last day')
    await pickDay('Last day', '14')
    await pickDay('First day', '12')
    expect(screen.getByLabelText('Last day').textContent).toBe('Sun, March 14, 2027')
  })


  it('converts weeks to days and shows the last day to answer', async () => {
    vi.setSystemTime(new Date(2027, 1, 20, 12))
    signedIn()
    let sent: { responseDeadlineDays?: number | null } = {}
    const fourteenth = { ...march, firstDay: '2027-03-14', lastDay: '2027-03-14' }
    server.use(
      http.put('*/api/gatherings/1', async ({ request }) => {
        sent = (await request.json()) as typeof sent
        return HttpResponse.json(fourteenth)
      }),
      getGetGatheringMockHandler(fourteenth),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
      getOverviewMockHandler(emptyOverview),
    )
    const { container } = renderApp('/gatherings/1/edit')
    await screen.findByLabelText('Title')
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '2')
    await userEvent.click(screen.getByRole('radio', { name: 'weeks' }))
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sat, February 27, 2027')
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent.responseDeadlineDays).toBe(14))
  })

  it('sets the number in days from a day in the calendar', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '14')
    await userEvent.click(screen.getByRole('radio', { name: 'weeks' }))
    await userEvent.click(screen.getByLabelText('Last day to answer'))
    const grid = await screen.findByRole('grid', { name: 'Last day to answer' })
    await userEvent.click(within(grid).getByRole('button', { name: /March 6th, 2027/ }))
    expect(screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value).toBe('7')
    expect(screen.getByRole('radio', { name: 'days' }).getAttribute('aria-checked')).toBe('true')
  })

  it('offers the last day to answer from today up to two days before the first day', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    expect(screen.getByLabelText('Last day to answer').hasAttribute('disabled')).toBe(true)
    await pickDay('First day', '14')
    await userEvent.click(screen.getByLabelText('Last day to answer'))
    const enabled = enabledDays(await screen.findByRole('grid', { name: 'Last day to answer' }))
    expect(enabled[0]).toMatch(/March 1st, 2027/)
    expect(enabled.at(-1)).toMatch(/March 12th, 2027/)
    expect(enabled.some((day) => /February 28th|March 13th/.test(day))).toBe(false)
  })

  it('moves the last day to answer with the first day', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '14')
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '7')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sat, March 6, 2027')
    await pickDay('First day', '21')
    expect(screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value).toBe('7')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sat, March 13, 2027')
  })

  it('sends no deadline for an empty number', async () => {
    signedIn()
    const stored = storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(stored[0]!.responseDeadlineDays).toBeNull()
  })

  it('keeps number and unit of the deadline for the next gathering', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    const stored = storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '1')
    await userEvent.click(screen.getByRole('radio', { name: 'weeks' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(stored[0]!.responseDeadlineDays).toBe(7)
    expect(screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value).toBe('1')
    expect(screen.getByRole('radio', { name: 'weeks' }).getAttribute('aria-checked')).toBe('true')
  })

  it('marks a last day to answer in the past', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    server.use(
      http.post('*/api/gatherings', () =>
        HttpResponse.json({ errors: [{ field: 'responseDeadlineDays', code: 'deadlineInPast' }] }, { status: 422 }),
      ),
    )
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const amount = screen.getByLabelText('Number of days or weeks')
    await waitFor(() => expect(amount.getAttribute('aria-invalid')).toBe('true'))
    expect(document.activeElement).toBe(amount)
    expect(screen.getByText('The last day to answer cannot lie in the past.')).toBeTruthy()
  })

  it.each([
    ['the number', () => userEvent.type(screen.getByLabelText('Number of days or weeks'), '{Backspace}1')],
    ['the first day', () => pickDay('First day', '19')],
  ])('saves again after a refused deadline once %s changes', async (_, change) => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    const sent: unknown[] = []
    server.use(
      http.post('*/api/gatherings', async ({ request }) => {
        sent.push(await request.json())
        if (sent.length === 1) {
          return HttpResponse.json({ errors: [{ field: 'responseDeadlineDays', code: 'deadlineInPast' }] }, { status: 422 })
        }
        return HttpResponse.json({ ...march, id: 20 }, { status: 201 })
      }),
    )
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByText('The last day to answer cannot lie in the past.')
    await change()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(sent).toHaveLength(2))
  })

  it.each([
    ['0', 'Enter a whole number of at least 1.'],
    ['5', 'The last day to answer cannot lie in the past.'],
    ['300000000', 'The last day to answer cannot lie in the past.'],
  ])('refuses the number %s before sending', async (amount, text) => {
    signedIn()
    let requests = 0
    server.use(
      http.post('*/api/gatherings', () => {
        requests++
        return HttpResponse.json({ ...march, id: 20 }, { status: 201 })
      }),
    )
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), amount)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(text)).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByLabelText('Number of days or weeks'))
    expect(requests).toBe(0)
  })

  it('opens the gathering with its span and the action to edit it', async () => {
    signedIn()
    server.use(
      getGetGatheringMockHandler({ ...march, description: 'We rehearse the April programme.' }),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
      getOverviewMockHandler(emptyOverview),
    )
    const { container } = renderApp('/gatherings/1')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend in March' })
    const edit = screen.getByRole('link', { name: 'Edit gathering' })
    expectPageAction(heading, edit)
    expect(edit.getAttribute('href')).toBe('/gatherings/1/edit')
    expect(edit.compareDocumentPosition(screen.getByText('We rehearse the April programme.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('offers no edit for an ended gathering', async () => {
    signedIn()
    server.use(getGetGatheringMockHandler(autumn), getListInvitationsMockHandler([]), getOverviewMockHandler(emptyOverview))
    renderApp('/gatherings/3')
    expect(await screen.findByRole('heading', { level: 1, name: 'Autumn camp' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Edit gathering' })).toBeNull()
  })
})

/** Renders the given gatherings and returns the row of the given title. */
async function rowOf(upcoming: ListedGathering[], past: ListedGathering[], title: string) {
  signedIn()
  server.use(getListGatheringsMockHandler({ upcoming, past }))
  const rendered = renderApp('/gatherings')
  return { ...rendered, row: (await screen.findByRole('link', { name: title })).closest('li')! }
}

describe('rows of the gathering list', () => {
  const counted: ResponseCounts = { accepted: 18, tentative: 3, declined: 6, pending: 4 }

  it('shows the tally bar, the counts and the last day to answer', async () => {
    const { row: found, container } = await rowOf([listed({ ...march, lastDayToAnswer: '2027-02-25' }, counted)], [], march.title)
    expect(found.querySelector('[data-slot="tally-bar"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(within(found).getByText('18 yes, 3 maybe, 6 no, 4 pending')).toBeTruthy()
    expect(within(found).getByText('Answers until 02/25/2027')).toBeTruthy()
    expect(deutsch('gatherings-counts', { ...counted })).toBe('18 Ja, 3 vielleicht, 6 Nein, 4 offen')
    expect(deutsch('gatherings-answer-until', { day: '25.02.2027' })).toBe('Antworten bis 25.02.2027')
    expect(await violations(container)).toEqual([])
  })

  it('names a passed deadline below the counts', async () => {
    const { row: found } = await rowOf([listed({ ...march, lastDayToAnswer: '2027-02-25', deadlinePassed: true }, counted)], [], march.title)
    expect(within(found).getByText('The deadline has passed.')).toBeTruthy()
    expect(deutsch('gatherings-deadline-passed')).toBe('Die Frist ist abgelaufen.')
  })

  it('shows no note without a deadline or for a past gathering', async () => {
    const { row: upcoming } = await rowOf(
      [listed(march, counted)],
      [listed({ ...autumn, lastDayToAnswer: '2026-09-01', deadlinePassed: true }, counted)],
      march.title,
    )
    expect(upcoming.textContent).not.toMatch(/Answers until|deadline/)
    const past = screen.getByRole('link', { name: autumn.title }).closest('li')!
    expect(within(past).getByText('18 yes, 3 maybe, 6 no, 4 pending')).toBeTruthy()
    expect(past.textContent).not.toMatch(/Answers until|deadline/)
  })

  it('says that nobody is invited yet', async () => {
    const { row: found } = await rowOf([listed(march)], [], march.title)
    expect(within(found).getByText('Nobody invited yet.')).toBeTruthy()
    expect(found.querySelector('[data-slot="tally-bar"]')).toBeNull()
    expect(deutsch('gatherings-no-invitations')).toBe('Noch niemand eingeladen.')
  })

  it('names one or no invitee of a cancelled gathering', async () => {
    const { row: one } = await rowOf(
      [listed({ ...march, cancelled: true }, { ...noCounts, declined: 1 }), listed({ ...april, cancelled: true })],
      [],
      march.title,
    )
    expect(within(one).getByText('One invited person was told of the cancellation.')).toBeTruthy()
    const none = screen.getByRole('link', { name: april.title }).closest('li')!
    expect(within(none).getByText('Nobody was invited.')).toBeTruthy()
    expect(deutsch('gatherings-cancelled-invitees', { count: 1 })).toBe('Eine eingeladene Person hat eine Absage bekommen.')
    expect(deutsch('gatherings-cancelled-invitees', { count: 0 })).toBe('Niemand war eingeladen.')
  })

  it('names the projects of a row below its places, without a link', async () => {
    const passion = { id: 8, name: 'Passion 2028' }
    const oratorio = { id: 7, name: 'Weihnachtsoratorium 2027' }
    const { row: upcoming, container } = await rowOf(
      [listed({ ...march, projects: [passion, oratorio] }), listed(april)],
      [listed({ ...autumn, projects: [passion] })],
      march.title,
    )
    const line = within(upcoming).getByText('Part of Passion 2028 and Weihnachtsoratorium 2027')
    expect(line.className).toContain('text-sm')
    expect(line.className).toContain('text-muted-foreground')
    expect(within(upcoming).getByText('Drübeck Abbey').compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(line).queryByRole('link')).toBeNull()
    const past = screen.getByRole('link', { name: autumn.title }).closest('li')!
    expect(within(past).getByText('Part of Passion 2028')).toBeTruthy()
    const without = screen.getByRole('link', { name: april.title }).closest('li')!
    expect(without.textContent).not.toMatch(/Part of/)
    expect(deutsch('gathering-part-of', { names: 'Passion 2028 und Weihnachtsoratorium 2027' })).toBe('Teil von Passion 2028 und Weihnachtsoratorium 2027')
    expect(await violations(container)).toEqual([])
  })

  it('names a span in words and shows one day as it reads', async () => {
    const day = { ...march, id: 5, title: 'Summer party', firstDay: '2027-06-19', lastDay: '2027-06-19' }
    const across = { ...march, id: 6, title: 'Advent trip', firstDay: '2027-11-29', lastDay: '2027-12-01' }
    const { row: found } = await rowOf([listed(day), listed(across)], [], day.title)
    expect(within(found).queryByRole('img')).toBeNull()
    expect(within(found).getByText('Jun').textContent).toBe('Jun19')
    const other = screen.getByRole('link', { name: across.title }).closest('li')!
    expect(within(other).getByRole('img', { name: 'November 29 to December 1' }).textContent).toBe('Nov–Dec29–1')
  })

  it.each([
    ['answers with an error', () => new HttpResponse(null, { status: 500 })],
    ['cannot reach the server', () => HttpResponse.error()],
  ])('shows an error alert in place of the sections when the API %s', async (_, answer) => {
    silenceProvokedErrors('Failed to fetch')
    signedIn()
    server.use(http.get('*/api/gatherings', answer))
    renderApp('/gatherings')
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    expect(screen.getByText('Something went wrong. Try again.').closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(screen.queryByRole('heading', { level: 2, name: 'Upcoming' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
  })
})
