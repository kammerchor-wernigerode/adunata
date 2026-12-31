// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createMemoryHistory } from '@tanstack/react-router'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListProjectsMockHandler,
  getListGatheringsMockHandler,
  getListAskedMockHandler,
  getListInvitationsMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectGatheringsMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, ListedGathering, ListedProject, ResponseCounts } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { gone, notAcceptedInForm, refusal, withoutReason } from '@/testing/answers'
import { focusedHeading, followDestination, pressWithFocusOnBody, renderApp, silenceProvokedErrors, statusRegions, violations } from '@/testing/app'
import { refuseBrowserStorage } from '@/testing/browserHistory'
import { emulateCoarsePointer } from '@/testing/fields'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)
const noCounts: ResponseCounts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

function listed(gathering: Gathering, counts: ResponseCounts = noCounts): ListedGathering {
  return { gathering, counts }
}

function listing(upcoming: Gathering[], past: Gathering[]) {
  return getListGatheringsMockHandler({ upcoming: upcoming.map((gathering) => listed(gathering)), past: past.map((gathering) => listed(gathering)), projects: [] })
}

beforeEach(() => {
  localStorage.clear()
})

const march: Gathering = {
  id: 1,
  title: 'Rehearsal weekend in March',
  places: ['Drübeck Abbey'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2027-03-12' },
  end: { date: '2027-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const april: Gathering = { ...march, id: 2, title: 'Concert in April', start: { date: '2027-04-30' }, end: { date: '2027-05-02' } }
const autumn: Gathering = { ...march, id: 3, title: 'Autumn camp', start: { date: '2026-10-01' }, end: { date: '2026-10-04' }, begun: true, ended: true }
const spring2026: Gathering = { ...march, id: 11, title: 'Spring concert', start: { date: '2026-04-18' }, end: { date: '2026-04-19' }, begun: true, ended: true }
const newYear: Gathering = { ...march, id: 12, title: 'New Year retreat', start: { date: '2025-12-30' }, end: { date: '2026-01-02' }, begun: true, ended: true }
const summer2025: Gathering = { ...march, id: 13, title: 'Summer tour', start: { date: '2025-07-04' }, end: { date: '2025-07-06' }, cancelled: true, begun: true, ended: true }
const autumn2024: Gathering = { ...march, id: 14, title: 'Autumn camp 2024', start: { date: '2024-10-03' }, end: { date: '2024-10-06' }, begun: true, ended: true }
const pastYears = [spring2026, newYear, summer2025, autumn2024]
const pastWithoutCurrentYear = [newYear, summer2025, autumn2024]
const emptyOverview = { rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }

/** Asserts that the page action follows the main heading outside of it, before any other control after the heading. */
function expectPageAction(heading: HTMLElement, action: HTMLElement) {
  expect(heading.contains(action)).toBe(false)
  expect(heading.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const controls = [...screen.getByRole('main').querySelectorAll('a, button, input')]
  expect(controls.find((control) => heading.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(action)
}

function signedIn() {
  server.use(
    getLegalLinksMockHandler({}),
    getListProjectsMockHandler([]),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getCurrentSessionMockHandler({
      id: 9,
      firstName: 'Ada',
      lastName: 'Lovelace',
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
    expect(shownTitles(upcoming)).toEqual(['Rehearsal weekend in March', 'Concert in April'])
    expect(shownTitles(past)).toEqual(['Autumn camp'])
    const first = within(upcoming).getByRole('link', { name: 'Rehearsal weekend in March' }).closest('li')!
    expect(within(first).getByRole('img', { name: 'March 12 to 14' }).textContent).toBe('Mar12–14')
    expect(within(first).getByText('Drübeck Abbey')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('leaves the line of the places out of a row without a place', async () => {
    signedIn()
    server.use(listing([{ ...march, places: [], projects: [{ id: 1, name: 'Passion' }] }], []))
    renderApp('/gatherings')
    const row = (await screen.findByRole('link', { name: 'Rehearsal weekend in March' })).closest('li')!
    expect([...row.querySelectorAll('p')].map((line) => line.textContent)).toEqual(['Part of Passion', 'Nobody invited yet.'])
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

  it('shows one card without a gathering and a project, which alone offers to create a gathering', async () => {
    signedIn()
    server.use(listing([], []))
    const history = createMemoryHistory({ initialEntries: ['/gatherings/new'] })
    history.push('/gatherings', { deleted: 'Autumn camp' })
    const { container } = renderApp(history)
    const card = await screen.findByRole('region', { name: 'No gatherings yet' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['No gatherings yet'])
    expect(within(card).getByText('All gatherings with their responses stand here.')).toBeTruthy()
    const [create, ...others] = screen.getAllByRole('link', { name: 'Create gathering' })
    expect(others).toEqual([])
    expect(card.contains(create!)).toBe(true)
    expect(create!.getAttribute('href')).toBe('/gatherings/new')
    expect(create!.getAttribute('data-variant')).toBe('default')
    expectPageAction(screen.getByRole('heading', { level: 1 }), screen.getByRole('link', { name: 'Create project' }))
    expect(screen.queryByRole('radiogroup')).toBeNull()
    const notice = screen.getByText('Autumn camp was deleted.')
    expect(notice.closest('[data-arrival-focus]')).toBeTruthy()
    expect(notice.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('gatherings-empty-title')).toBe('Noch keine Treffen')
    expect(deutsch('gatherings-empty-text')).toBe('Hier stehen alle Treffen mit ihren Antworten.')
  })

  it('shows no card while the only gathering has ended', async () => {
    const { section } = await renderPast([autumn])
    expect(shownTitles(section)).toEqual(['Autumn camp'])
    expect(within(screen.getByRole('heading', { level: 2, name: 'Upcoming' }).closest('section')!).getByText('No upcoming gatherings.')).toBeTruthy()
    expect(screen.queryByText('No gatherings yet')).toBeNull()
    expect(section.contains(screen.getByRole('link', { name: 'Create gathering' }))).toBe(false)
    expect(deutsch('gatherings-no-upcoming')).toBe('Keine kommenden Treffen.')
  })

  it('shows no empty state when the list fails to load', async () => {
    signedIn()
    server.use(http.get('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings')
    await screen.findByRole('button', { name: 'Try again' })
    expect(screen.queryByText(/^No (gatherings yet|upcoming gatherings\.)$/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Create gathering' })).toBeTruthy()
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
  return within(section).queryAllByRole('link', { name: /^(?!Edit )/ }).map((link) => link.textContent)
}

describe('retry of the gathering list', () => {
  it('moves the focus to the main heading once "Try again" loads the list', async () => {
    signedIn()
    server.use(listing([march], []))
    server.use(http.get('*/api/gatherings', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/gatherings')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('heading', { level: 2, name: 'Upcoming' })
    await waitFor(() => expect(focusedHeading()).toBe('H1 Gatherings'))
  })
})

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

  it('follows a year closed in another tab', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    expect(openYears(section)).toEqual(['2025'])
    localStorage.setItem('adunata.past-years', '{"2025":false}')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'adunata.past-years' })))
    expect(openYears(section)).toEqual([])
  })

  it('keeps a closed year closed after a visit to another page while the browser refuses to store it', async () => {
    refuseBrowserStorage()
    const { router, section } = await renderPast(pastWithoutCurrentYear)
    await userEvent.click(yearTrigger(section, '2025'))
    expect(localStorage.getItem('adunata.past-years')).toBeNull()
    await act(() => router.navigate({ to: '/gatherings/new' }))
    await screen.findByRole('heading', { level: 1, name: 'Create gathering' })
    await followDestination('Gatherings')
    const past = (await screen.findByRole('heading', { level: 2, name: 'Past' })).closest('section')!
    expect(openYears(past)).toEqual([])
  })

  it('lists a gathering over New Year in the year of its first day', async () => {
    const { section } = await renderPast(pastWithoutCurrentYear)
    const year2025 = yearTrigger(section, '2025').closest('[data-slot="collapsible"]') as HTMLElement
    expect(within(year2025).getByRole('link', { name: 'New Year retreat' })).toBeTruthy()
  })

  it('shows the label and the members told of a cancelled gathering in a year', async () => {
    signedIn()
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [listed(newYear), listed(summer2025, { ...noCounts, accepted: 2, pending: 1, notified: 3 })], projects: [] }))
    renderApp('/gatherings')
    const row = (await screen.findByRole('link', { name: 'Summer tour' })).closest('li')!
    expect(within(row).getByText('Cancelled').className).toContain('border-dashed')
    expect(within(row).getByText('3 invitees were told of the cancellation.')).toBeTruthy()
    expect(row.querySelector('[data-slot="tally-bar"]')).toBeNull()
    expect(deutsch('gatherings-cancelled-invitees', { count: 3 })).toBe('3 Eingeladene haben eine Absage bekommen.')
  })

  it('leaves out "Past" without past gatherings', async () => {
    signedIn()
    server.use(listing([march], []))
    renderApp('/gatherings')
    await screen.findByRole('link', { name: march.title })
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Upcoming'])
  })
})

/** Opens the calendar of a day field and picks a day of the month it shows. Days 18 to 20 never appear twice in one month view. */
async function pickDay(label: string, dayOfMonth: string) {
  await userEvent.click(screen.getByLabelText(label))
  const grid = await screen.findByRole('grid', { name: label })
  await userEvent.click(within(grid).getByText(dayOfMonth))
}

async function pickFirstDayInNextMonth(day: RegExp) {
  await userEvent.click(screen.getByLabelText('First day'))
  await userEvent.click(await screen.findByRole('button', { name: 'Go to the Next Month' }))
  await userEvent.click(within(screen.getByRole('grid', { name: 'First day' })).getByRole('button', { name: day }))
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
      const gathering = { ...input, id: 20 + stored.length, cancelled: false, ended: false, projects: [] }
      stored.push(gathering)
      return HttpResponse.json(gathering, { status: 201 })
    }),
    http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: stored.map((gathering) => listed(gathering)), past: [], projects: [] })),
  )
  return stored
}

function placesInput() {
  return screen.getByRole<HTMLInputElement>('combobox', { name: 'Places (optional)' })
}

/** The line that names the gathering stored with save and add another. It comes before the announcements of the places. */
function savedLine() {
  return statusRegions()[0]!
}

function fieldOf(name: string) {
  return name === 'Places (optional)' ? placesInput() : screen.getByLabelText(name)
}

async function fillNew() {
  await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
  await userEvent.type(placesInput(), 'Wernigerode')
  await userEvent.type(screen.getByLabelText('Description (optional)'), 'We rehearse.')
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

  it('fills the form with the other gathering after a move between two forms', async () => {
    signedIn()
    server.use(http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(params.id === '1' ? march : april)))
    const { router } = renderApp('/gatherings/1/edit')
    await screen.findByRole('heading', { level: 1, name: 'Edit Rehearsal weekend in March' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/edit', params: { gatheringId: '2' } }))
    await screen.findByRole('heading', { level: 1, name: 'Edit Concert in April' })
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Edit Rehearsal weekend in March' })
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Rehearsal weekend in March')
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
    expect(screen.getByLabelText<HTMLInputElement>('Description (optional)').value).toBe('We rehearse.')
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
    expect(screen.getAllByRole('status').filter((region) => region.textContent.endsWith('saved.'))).toHaveLength(1)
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
        HttpResponse.json({ errors: [{ field: 'start', code: 'firstDayInPast' }] }, { status: 422 }),
      ),
    )
    await pickDay('First day', '18')
    await pickDay('Last day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    const firstDay = screen.getByLabelText('First day')
    await waitFor(() => expect(firstDay.getAttribute('aria-invalid')).toBe('true'))
    expect(savedLine().textContent).toBe('')
    await waitFor(() => expect(document.activeElement).toBe(firstDay))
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
    await waitFor(() => expect(isLocked(next)).toBe(true))
    expect(save.hasAttribute('disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(isLocked(next)).toBe(false))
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
    await waitFor(() => expect(isLocked(save)).toBe(true))
    for (const control of save.closest('form')!.querySelectorAll(`input, textarea, button:not([id="${save.id}"])`)) expect(control.matches(':disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(isLocked(save)).toBe(false))
  })

  it('shows a failed save as an error alert in a region that was there before', async () => {
    signedIn()
    server.use(http.post('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    await fillNew()
    const save = screen.getByRole('button', { name: 'Save' })
    const region = [...save.closest('form')!.querySelectorAll<HTMLElement>('[role="alert"]:not([data-slot])')].at(-1)!
    expect(region.textContent).toBe('')
    await userEvent.click(save)
    const alert = await within(region).findByText('Adunata did not answer. Try again in a moment.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
  })

  it.each(['Save', 'Save & add another'])('returns the focus to "%s" after a failed save', async (name) => {
    signedIn()
    server.use(http.post('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    await fillNew()
    const pressed = screen.getByRole<HTMLButtonElement>('button', { name })
    await pressWithFocusOnBody(pressed)
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(pressed)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(pressed))
  })

  it('shows a new alert when a save fails a second time', async () => {
    signedIn()
    server.use(http.post('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    await fillNew()
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await userEvent.click(save)
    const first = (await screen.findByText('Adunata did not answer. Try again in a moment.')).closest('[data-slot="alert"]')
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await userEvent.click(save)
    await waitFor(() => expect(isLocked(save)).toBe(false))
    const second = screen.getByText('Adunata did not answer. Try again in a moment.').closest('[data-slot="alert"]')
    expect(second).not.toBeNull()
    expect(second).not.toBe(first)
  })

  it('opens no page when the organizer leaves while the save is on its way', async () => {
    signedIn()
    const saves: (() => void)[] = []
    const lists: (() => void)[] = []
    server.use(
      http.post('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => saves.push(resolve))
        return HttpResponse.json({ ...march, id: 20 }, { status: 201 })
      }),
      http.get('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => lists.push(resolve))
        return HttpResponse.json({ upcoming: [], past: [], projects: [] })
      }),
    )
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await followDestination('Gatherings')
    await waitFor(() => expect(lists).toHaveLength(1))
    for (const answer of saves) answer()
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    for (const answer of lists) answer()
    await screen.findByRole('heading', { level: 2, name: 'No gatherings yet' })
    expect(router.state.location.pathname).toBe('/gatherings')
    expect(requests.filter((request) => request.startsWith('GET /api/gatherings/'))).toEqual([])
  })

  it('names the saved gathering when the organizer came back before the next page opened', async () => {
    signedIn()
    storing()
    const lists: (() => void)[] = []
    server.use(
      http.get(
        '*/api/gatherings',
        async () => {
          await new Promise<void>((resolve) => lists.push(resolve))
          return HttpResponse.json({ upcoming: [], past: [], projects: [] })
        },
        { once: true },
      ),
    )
    const { router } = renderApp('/gatherings/new')
    await fillNew()
    await followDestination('Gatherings')
    await waitFor(() => expect(lists).toHaveLength(1))
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of lists) answer()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(router.state.location.pathname).toBe('/gatherings/new')
  })

  it.each(['Save', 'Save & add another'])('names a gathering that "%s" stored while the organizer was away once they come back', async (name) => {
    signedIn()
    const saves: (() => void)[] = []
    const lists: (() => void)[] = []
    server.use(
      http.post('*/api/gatherings', async ({ request }) => {
        const input = (await request.json()) as GatheringInput
        await new Promise<void>((resolve) => saves.push(resolve))
        return HttpResponse.json({ ...march, ...input, id: 20 }, { status: 201 })
      }),
      http.get('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => lists.push(resolve))
        return HttpResponse.json({ upcoming: [], past: [], projects: [] })
      }),
    )
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await followDestination('Gatherings')
    await waitFor(() => expect(lists.length).toBeGreaterThan(0))
    for (const answer of saves) answer()
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of lists) answer()
    expect(router.state.location.pathname).toBe('/gatherings/new')
    expect(screen.getByRole('link', { name: 'Rehearsal weekend' })).toBeTruthy()
    expect(screen.getByLabelText('First day').textContent).not.toMatch(/2027/)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(false)
    expect(requests.filter((request) => request === 'POST /api/gatherings')).toHaveLength(1)
  })

  it('sends nothing when the organizer presses "Save" while the next page loads', async () => {
    signedIn()
    const lists: (() => void)[] = []
    server.use(
      http.get('*/api/gatherings', async () => {
        await new Promise<void>((resolve) => lists.push(resolve))
        return HttpResponse.json({ upcoming: [], past: [], projects: [] })
      }),
    )
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/new')
    await fillNew()
    await followDestination('Gatherings')
    await waitFor(() => expect(lists).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    for (const answer of lists) answer()
    await screen.findByRole('heading', { level: 2, name: 'No gatherings yet' })
    expect(router.state.location.pathname).toBe('/gatherings')
    expect(requests).not.toContain('POST /api/gatherings')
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
    server.use(getGetGatheringMockHandler({ ...march, start: { date: '2027-03-12' }, end: { date: '2027-03-25' } }))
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
    expect(screen.getByText(/After that, members/).textContent).toBe('Last day to answer: Sun, March 7, 2027. After that, members can only decline.')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sun, March 7, 2027')
    expect(deutsch('gathering-deadline-question')).toBe('Wie lange vor dem ersten Tag endet die Frist?')
    expect(deutsch('gathering-deadline-hint')).toBe('Leer heißt keine Frist.')
    expect(deutsch('gathering-deadline-sentence', { day: 'So., 7. März 2027' })).toBe(
      'Letzter Tag für Antworten: So., 7. März 2027. Danach können Mitglieder nur noch absagen.',
    )
  })

  it('promises no late decline when the gathering begins right after the last day to answer', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '14')
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '1')
    expect(screen.getByText(/^Last day to answer:/).textContent).toBe('Last day to answer: Sat, March 13, 2027')
    expect(screen.queryByText(/members can only decline/)).toBeNull()
    expect(deutsch('gathering-deadline-ahead', { day: 'Sa., 13. März 2027' })).toBe('Letzter Tag für Antworten: Sa., 13. März 2027')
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

  it('returns to the gathering on cancel and stores no change', async () => {
    signedIn()
    server.use(getGetGatheringMockHandler(march), getListInvitationsMockHandler([]), getListMembersMockHandler([]), getOverviewMockHandler(emptyOverview), listing([march], []))
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/1/edit')
    await userEvent.type(await screen.findByLabelText('Title'), ' changed')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await screen.findByRole('heading', { level: 1, name: /^(Rehearsal weekend in March|Gatherings)$/ })
    expect(router.state.location.pathname).toBe('/gatherings/1')
    expect(requests.filter((request) => !request.startsWith('GET'))).toEqual([])
  })

  it('marks a last day before the first day', async () => {
    signedIn()
    const stored = storing()
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await userEvent.type(placesInput(), 'Drübeck Abbey')
    await pickDay('Last day', '18')
    await pickDay('First day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const lastDay = screen.getByLabelText('Last day')
    await waitFor(() => expect(lastDay.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(lastDay))
    expect(document.getElementById(lastDay.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'The last day cannot lie before the first day.',
    )
    expect(await violations(container)).toEqual([])
    expect(stored).toEqual([])
  })

  it('drops the refusal of the deadline once the first day leaves room for it', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await fillNew()
    const amount = screen.getByLabelText('Number of days or weeks')
    await userEvent.type(amount, '5')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The last day to answer cannot lie in the past.')).toBeTruthy()
    await pickDay('First day', '19')
    await waitFor(() => expect(amount.getAttribute('aria-invalid')).toBeNull())
  })

  it.each([
    ['Title', 'x'.repeat(201), 'This is too long.'],
    ['Title', 'Rehearsal\tweekend', 'This value is not valid.'],
    ['Description (optional)', 'x'.repeat(5001), 'This is too long.'],
    ['Description (optional)', 'We\u0007rehearse', 'This value is not valid.'],
    ['Places (optional)', 'x'.repeat(201), 'A place has at most 200 characters.'],
    ['Places (optional)', Array.from({ length: 21 }, (_, index) => `Hall ${index}`).join(', '), 'A gathering has at most 20 places.'],
    ['Places (optional)', 'Drübeck\u0007Abbey', 'This value is not valid.'],
    ['First day', '', 'Fill in this field.'],
  ])('refuses the field "%s" before sending', async (label, value, text) => {
    emulateCoarsePointer()
    signedIn()
    const stored = storing()
    renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    const entered = { Title: 'Rehearsal weekend', 'Places (optional)': 'Wernigerode', 'First day': '2027-03-12', 'Last day': '2027-03-14', [label]: value }
    for (const [name, content] of Object.entries(entered)) fireEvent.change(fieldOf(name), { target: { value: content } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(text)).toBeTruthy()
    const refused = fieldOf(label)
    await waitFor(() => expect(document.activeElement).toBe(refused))
    expect(refused.getAttribute('aria-invalid')).toBe('true')
    expect(stored).toEqual([])
  })

  it('sends texts at their limits', async () => {
    emulateCoarsePointer()
    signedIn()
    const stored = storing()
    renderApp('/gatherings/new')
    const places = Array.from({ length: 20 }, (_, index) => String(index).padStart(200, 'x'))
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'x'.repeat(200) } })
    fireEvent.change(placesInput(), { target: { value: places.join(',') } })
    fireEvent.change(screen.getByLabelText('Description (optional)'), { target: { value: `x\n${'x'.repeat(4998)}` } })
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2027-03-12' } })
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-03-14' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(stored).toHaveLength(1))
    expect(stored[0]!.places).toEqual(places)
  })

  it('checks an opened place with the text in the field', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    fireEvent.change(placesInput(), { target: { value: 'x'.repeat(201) } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const tooLong = 'A place has at most 200 characters.'
    expect(await screen.findByText(tooLong)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /^Change x/ }))
    expect(screen.getByText(tooLong)).toBeTruthy()
    await userEvent.type(placesInput(), '{Backspace}')
    await waitFor(() => expect(placesInput().getAttribute('aria-invalid')).toBeNull())
  })

  it('keeps the refusal of a deadline until the number is one the client accepts', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await fillNew()
    const amount = screen.getByLabelText('Number of days or weeks')
    await userEvent.type(amount, '50')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The last day to answer cannot lie in the past.')).toBeTruthy()
    fireEvent.change(amount, { target: { value: '40' } })
    await act(async () => undefined)
    expect(amount.getAttribute('aria-invalid')).toBe('true')
    fireEvent.change(amount, { target: { value: '1' } })
    await waitFor(() => expect(amount.getAttribute('aria-invalid')).toBeNull())
  })

  it('tells which fields are required and marks the optional ones', async () => {
    emulateCoarsePointer()
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    for (const field of [screen.getByLabelText<HTMLInputElement>('Title'), screen.getByLabelText<HTMLInputElement>('First day'), screen.getByLabelText<HTMLInputElement>('Last day')]) {
      expect([field.ariaRequired, field.required, field.ariaInvalid]).toEqual(['true', false, null])
    }
    expect(placesInput().ariaRequired).toBeNull()
    expect(deutsch('gathering-places')).toBe('Orte (freiwillig)')
    expect(screen.getByLabelText('Description (optional)').ariaRequired).toBeNull()
    expect(screen.getByRole('group', { name: 'Deadline for responses (optional)' })).toBeTruthy()
    expect(deutsch('gathering-deadline')).toBe('Frist für Antworten (freiwillig)')
  })

  it('marks a first day in the past', async () => {
    signedIn()
    server.use(
      http.post('*/api/gatherings', () =>
        HttpResponse.json({ errors: [{ field: 'start', code: 'firstDayInPast' }] }, { status: 422 }),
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
    await waitFor(() => expect(document.activeElement).toBe(firstDay))
    expect(document.getElementById(firstDay.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'The first day cannot lie in the past.',
    )
    expect(await violations(container)).toEqual([])
  })

  it('closes the calendar after a choice, returns the focus and stays open while the month turns', async () => {
    signedIn()
    renderApp('/gatherings/new')
    const firstDay = await screen.findByLabelText('First day')
    await userEvent.click(firstDay)
    await userEvent.click(await screen.findByRole('button', { name: 'Go to the Next Month' }))
    const grid = screen.getByRole('grid', { name: 'First day' })
    expect(firstDay.textContent).toBe('Choose a day')
    await userEvent.click(within(grid).getByRole('button', { name: /April 19th, 2027/ }))
    await waitFor(() => expect(screen.queryByRole('grid')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(firstDay))
    expect(firstDay.textContent).toBe('Mon, April 19, 2027')
  })

  it('drops the line of the stored gathering and focuses the first day when the next save lacks its days', async () => {
    signedIn()
    const stored = storing()
    renderApp('/gatherings/new')
    await fillNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findAllByText('Fill in this field.')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('First day')))
    expect(savedLine().textContent).toBe('')
    expect(stored).toHaveLength(1)
  })

  it('opens the empty first day at the month of the stored gathering, also after a refused save, until a day is chosen', async () => {
    signedIn()
    storing()
    renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    const firstDay = screen.getByLabelText('First day')
    await pickFirstDayInNextMonth(/April 19th, 2027/)
    await pickDay('Last day', '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(firstDay.getAttribute('aria-invalid')).toBe('true'))
    await userEvent.click(firstDay)
    const grid = await screen.findByRole('grid', { name: 'First day' })
    expect(within(grid).getByRole('button', { name: /April 19th, 2027/ })).toBeTruthy()
    expect(within(grid).queryByRole('button', { name: /selected/ })).toBeNull()
    expect(firstDay.textContent).toBe('Choose a day')
    await userEvent.keyboard('{Escape}')
    await pickFirstDayInNextMonth(/May 19th, 2027/)
    await userEvent.click(firstDay)
    const reopened = await screen.findByRole('grid', { name: 'First day' })
    expect(within(reopened).getByRole('button', { name: /May 19th, 2027, selected/ })).toBeTruthy()
  })

  it('offers no last day to answer when none is left before the first day', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '10')
    expect(screen.getByLabelText('Last day to answer').hasAttribute('disabled')).toBe(true)
    await pickDay('First day', '11')
    expect(screen.getByLabelText('Last day to answer').hasAttribute('disabled')).toBe(false)
  })

  it('begins the limits of a native last day to answer at a stored day in the past', async () => {
    emulateCoarsePointer()
    signedIn()
    server.use(getGetGatheringMockHandler({ ...march, start: { date: '2027-03-20' }, end: { date: '2027-03-21' }, responseDeadlineDays: 14, lastDayToAnswer: '2027-03-06' }))
    renderApp('/gatherings/1/edit')
    const day = await screen.findByLabelText<HTMLInputElement>('Last day to answer')
    expect([day.value, day.min, day.max]).toEqual(['2027-03-06', '2027-03-06', '2027-03-19'])
  })

  it('keeps a refused last day to answer until it is cleared when an earlier first day leaves none', async () => {
    emulateCoarsePointer()
    signedIn()
    renderApp('/gatherings/new')
    const firstDay = await screen.findByLabelText('First day')
    fireEvent.change(firstDay, { target: { value: '2027-03-14' } })
    const day = screen.getByLabelText<HTMLInputElement>('Last day to answer')
    fireEvent.change(day, { target: { value: '2027-03-14' } })
    fireEvent.change(firstDay, { target: { value: '2027-03-10' } })
    expect([day.value, day.min]).toEqual(['2027-03-14', ''])
    expect(screen.getByText('No day to answer is left before the first day. Clear the field.')).toBeTruthy()
    fireEvent.change(day, { target: { value: '' } })
    expect(screen.queryByText(/^No day to answer is left/)).toBeNull()
    expect(day.disabled).toBe(true)
    expect(deutsch('error-deadline-no-day-left')).toBe('Vor dem ersten Tag ist kein Tag für Antworten mehr frei. Leere das Feld.')
  })

  it('refuses empty days before sending and focuses the first one', async () => {
    signedIn()
    const stored = storing()
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await userEvent.type(placesInput(), 'Wernigerode')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findAllByText('Fill in this field.')).toHaveLength(2)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('First day')))
    expect(await violations(container)).toEqual([])
    expect(stored).toEqual([])
  })

  it('refuses a changed first day in the past but saves the stored one of a running gathering', async () => {
    emulateCoarsePointer()
    signedIn()
    const running = { ...march, start: { date: '2027-03-08' }, end: { date: '2027-03-12' } }
    const sent: GatheringInput[] = []
    server.use(
      http.put('*/api/gatherings/1', async ({ request }) => {
        sent.push((await request.json()) as GatheringInput)
        return HttpResponse.json(running)
      }),
      getGetGatheringMockHandler(running),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
      getOverviewMockHandler(emptyOverview),
    )
    renderApp('/gatherings/1/edit')
    const firstDay = await screen.findByLabelText<HTMLInputElement>('First day')
    expect(firstDay.min).toBe('2027-03-08')
    fireEvent.change(firstDay, { target: { value: '2027-03-09' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The first day cannot lie in the past.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(firstDay))
    expect(sent).toEqual([])
    fireEvent.change(firstDay, { target: { value: '2027-03-08' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ start: { date: '2027-03-08' }, end: { date: '2027-03-12' } })
  })

  it('keeps the last day when a native first day is cleared', async () => {
    emulateCoarsePointer()
    signedIn()
    server.use(getGetGatheringMockHandler(march))
    renderApp('/gatherings/1/edit')
    const day = await screen.findByLabelText<HTMLInputElement>('First day')
    expect([day.value, day.defaultValue]).toEqual(['2027-03-12', ''])
    fireEvent.change(day, { target: { value: '2027-03-13' } })
    expect(day.defaultValue).toBe('')
    fireEvent.change(day, { target: { value: '2027-03-12' } })
    fireEvent.change(day, { target: { value: '' } })
    expect(screen.getByLabelText<HTMLInputElement>('First day').value).toBe('')
    expect(screen.getByLabelText<HTMLInputElement>('Last day').value).toBe('2027-03-14')
  })

  it('keeps the length of the gathering while digits of a native first day are typed', async () => {
    vi.setSystemTime(new Date(2027, 1, 1, 12))
    emulateCoarsePointer()
    signedIn()
    server.use(getGetGatheringMockHandler({ ...march, start: { date: '2027-03-14' }, end: { date: '2027-03-16' } }))
    renderApp('/gatherings/1/edit')
    const firstDay = await screen.findByLabelText('First day')
    for (const value of ['', '2027-02-14', '2027-02-01', '2027-02-10']) fireEvent.change(firstDay, { target: { value } })
    expect(screen.getByLabelText<HTMLInputElement>('Last day').value).toBe('2027-02-12')
  })

  it('moves no last day that was chosen while the first day was cleared', async () => {
    emulateCoarsePointer()
    signedIn()
    server.use(getGetGatheringMockHandler(march))
    renderApp('/gatherings/1/edit')
    const firstDay = await screen.findByLabelText('First day')
    fireEvent.change(firstDay, { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-03-20' } })
    fireEvent.change(firstDay, { target: { value: '2027-03-18' } })
    expect(screen.getByLabelText<HTMLInputElement>('Last day').value).toBe('2027-03-20')
  })

  it('takes a last day to answer that was too late once the first day moves behind it', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    emulateCoarsePointer()
    signedIn()
    renderApp('/gatherings/new')
    const firstDay = await screen.findByLabelText('First day')
    fireEvent.change(firstDay, { target: { value: '2027-03-14' } })
    const day = screen.getByLabelText<HTMLInputElement>('Last day to answer')
    fireEvent.change(day, { target: { value: '2027-03-14' } })
    fireEvent.change(firstDay, { target: { value: '2027-03-20' } })
    expect([screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value, day.value]).toEqual(['6', '2027-03-14'])
    expect(screen.queryByText(/^Choose a day up to/)).toBeNull()
    for (const value of ['2027-04-14', '2027-03-10']) fireEvent.change(firstDay, { target: { value } })
    expect([screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value, day.value]).toEqual(['', '2027-03-14'])
    expect(screen.getByText('Choose a day up to March 9, 2027.')).toBeTruthy()
  })

  it('refuses a native last day to answer that is too late and takes a cleared one as no deadline', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    emulateCoarsePointer()
    signedIn()
    const stored = storing()
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await userEvent.type(placesInput(), 'Wernigerode')
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2027-03-14' } })
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-03-14' } })
    const amount = screen.getByLabelText<HTMLInputElement>('Number of days or weeks')
    await userEvent.type(amount, '7')
    const day = screen.getByLabelText<HTMLInputElement>('Last day to answer')
    expect([day.min, day.max]).toEqual(['2027-03-01', '2027-03-13'])
    fireEvent.change(day, { target: { value: '2027-03-14' } })
    expect(document.getElementById(day.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Choose a day up to March 13, 2027.')
    await userEvent.click(screen.getByRole('radio', { name: 'weeks' }))
    expect([amount.value, day.value]).toEqual(['', '2027-03-14'])
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(document.activeElement).toBe(day))
    expect(screen.getByText('Choose a day up to March 13, 2027.')).toBeTruthy()
    expect(stored).toEqual([])
    expect(amount.getAttribute('aria-invalid')).toBeNull()
    expect(await violations(container)).toEqual([])
    fireEvent.change(day, { target: { value: '' } })
    expect(amount.value).toBe('')
    expect(screen.queryByText(/^Choose a day up to/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(stored).toHaveLength(1))
    expect(stored[0]!.responseDeadlineDays).toBeNull()
    expect(deutsch('error-deadline-too-late', { day: '13. März 2027' })).toBe('Wähle einen Tag bis 13. März 2027.')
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
    server.use(getGetGatheringMockHandler({ ...march, start: { date: '2027-03-08' }, end: { date: '2027-03-12' } }))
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
    const fourteenth = { ...march, start: { date: '2027-03-14' }, end: { date: '2027-03-14' } }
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
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sun, February 28, 2027')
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
    await userEvent.click(within(grid).getByRole('button', { name: /March 7th, 2027/ }))
    expect(screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value).toBe('7')
    expect(screen.getByRole('radio', { name: 'days' }).getAttribute('aria-checked')).toBe('true')
  })

  it('offers the last day to answer from today up to the day before the first day', async () => {
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    expect(screen.getByLabelText('Last day to answer').hasAttribute('disabled')).toBe(true)
    await pickDay('First day', '14')
    await userEvent.click(screen.getByLabelText('Last day to answer'))
    const enabled = enabledDays(await screen.findByRole('grid', { name: 'Last day to answer' }))
    expect(enabled[0]).toMatch(/March 1st, 2027/)
    expect(enabled.at(-1)).toMatch(/March 13th, 2027/)
    expect(enabled.some((day) => /February 28th|March 14th/.test(day))).toBe(false)
  })

  it('moves the last day to answer with the first day', async () => {
    signedIn()
    renderApp('/gatherings/new')
    await screen.findByLabelText('First day')
    await pickDay('First day', '14')
    await userEvent.type(screen.getByLabelText('Number of days or weeks'), '7')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sun, March 7, 2027')
    await pickDay('First day', '21')
    expect(screen.getByLabelText<HTMLInputElement>('Number of days or weeks').value).toBe('7')
    expect(screen.getByLabelText('Last day to answer').textContent).toBe('Sun, March 14, 2027')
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
    await waitFor(() => expect(document.activeElement).toBe(amount))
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
    ['99999999999999999999', 'The last day to answer cannot lie in the past.'],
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
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Number of days or weeks')))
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

async function rowOf(upcoming: ListedGathering[], past: ListedGathering[], title: string) {
  signedIn()
  server.use(getListGatheringsMockHandler({ upcoming, past, projects: [] }))
  const rendered = renderApp('/gatherings')
  return { ...rendered, row: (await screen.findByRole('link', { name: title })).closest('li')! }
}

describe('rows of the gathering list', () => {
  const counted: ResponseCounts = { accepted: 18, tentative: 3, declined: 6, pending: 4, notified: 31 }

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
      [listed({ ...march, cancelled: true }, { ...noCounts, declined: 1, notified: 1 }), listed({ ...april, cancelled: true })],
      [],
      march.title,
    )
    expect(within(one).getByText('One invited person was told of the cancellation.')).toBeTruthy()
    const none = screen.getByRole('link', { name: april.title }).closest('li')!
    expect(within(none).getByText('Nobody was invited.')).toBeTruthy()
    expect(deutsch('gatherings-cancelled-invitees', { count: 1 })).toBe('Eine eingeladene Person hat eine Absage bekommen.')
    expect(deutsch('gatherings-cancelled-invitees', { count: 0 })).toBe('Niemand war eingeladen.')
  })

  it('counts only the notified invitees of a cancelled gathering', async () => {
    const { row: some } = await rowOf(
      [listed({ ...march, cancelled: true }, { ...noCounts, pending: 5, notified: 2 }), listed({ ...april, cancelled: true }, { ...noCounts, pending: 5 })],
      [],
      march.title,
    )
    expect(within(some).getByText('2 invitees were told of the cancellation.')).toBeTruthy()
    const none = screen.getByRole('link', { name: april.title }).closest('li')!
    expect(within(none).getByText('Nobody was told of the cancellation.')).toBeTruthy()
    expect(deutsch('notify-cancelled-nobody')).toBe('Niemand hat eine Absage bekommen.')
  })

  it('names a span in words and shows one day as it reads', async () => {
    const day = { ...march, id: 5, title: 'Summer party', start: { date: '2027-06-19' }, end: { date: '2027-06-19' } }
    const across = { ...march, id: 6, title: 'Advent trip', start: { date: '2027-11-29' }, end: { date: '2027-12-01' } }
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
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    expect(screen.getByText('Adunata did not answer. Try again in a moment.').closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(screen.queryByRole('heading', { level: 2, name: 'Upcoming' })).toBeNull()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
  })
})

const unspanned = { description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }

function projectNamed(id: number, name: string, span: Partial<ListedProject> = {}): ListedProject {
  return { ...unspanned, id, name, ...span }
}

/** The project as a gathering names it. */
function named({ id, name }: ListedProject) {
  return { id, name }
}

function changed(gathering: Gathering, changes: Partial<Gathering>): Gathering {
  return { ...gathering, ...changes }
}

function failingStorage(): never {
  throw new Error('storage unavailable')
}

function pastProject(id: number, name: string, firstDay: string, lastDay: string): ListedProject {
  return projectNamed(id, name, { firstDay, lastDay, gatheringCount: 1, past: true })
}

function byProject(upcoming: Gathering[], past: Gathering[], projects: ListedProject[]) {
  signedIn()
  server.use(getListGatheringsMockHandler({ upcoming: upcoming.map((gathering) => listed(gathering)), past: past.map((gathering) => listed(gathering)), projects }))
}

function sectionOf(name: string) {
  return screen.getByRole('heading', { level: 2, name }).closest('section')!
}

function chip(name: string) {
  return screen.getByRole('radio', { name })
}

function groupHeads(section: HTMLElement, level: 3 | 4) {
  return within(section)
    .queryAllByRole('heading', { level })
    .map((heading) => within(heading).queryByRole('link')?.textContent)
    .filter((name) => name !== undefined)
}

const oratorio = projectNamed(7, 'Weihnachtsoratorium', { firstDay: '2027-03-12', lastDay: '2027-05-02', gatheringCount: 2 })
const passion = projectNamed(8, 'Passion', { firstDay: '2027-03-12', lastDay: '2027-03-14', gatheringCount: 1 })
const inBoth: Gathering = { ...march, projectIds: [7, 8] }
const inOratorio: Gathering = { ...april, projectIds: [7] }

describe('gathering list by project', () => {
  it('stands by project without a remembered order', async () => {
    byProject([inBoth, inOratorio], [autumn], [oratorio, passion])
    const { container } = renderApp('/gatherings')
    const order = await screen.findByRole('radiogroup', { name: 'Order' })
    expect(within(order).getAllByRole('radio').map((radio) => [radio.textContent, radio.getAttribute('aria-checked')])).toEqual([
      ['By project', 'true'],
      ['By date', 'false'],
    ])
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Current projects', 'Without project'])
    expect(await violations(container)).toEqual([])
  })

  it('opens in the remembered order after a reload', async () => {
    byProject([march], [autumn], [oratorio])
    const first = renderApp('/gatherings')
    await userEvent.click(await screen.findByRole('radio', { name: 'By date' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Upcoming' })).toBeTruthy()
    first.unmount()
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    expect(chip('By date').getAttribute('aria-checked')).toBe('true')
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Current projects', 'Upcoming', 'Past'])
    expect(localStorage.getItem('adunata.gathering-order')).toBe('date')
  })

  it('stands by project when the device holds an unknown order', async () => {
    localStorage.setItem('adunata.gathering-order', 'newest')
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    expect(chip('By project').getAttribute('aria-checked')).toBe('true')
  })

  it('follows an order chosen in another tab', async () => {
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    localStorage.setItem('adunata.gathering-order', 'date')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'adunata.gathering-order' })))
    expect(chip('By date').getAttribute('aria-checked')).toBe('true')
  })

  it.each([
    ['', () => {}, 'date'],
    [' while the browser refuses to store the order', refuseBrowserStorage, null],
  ])('opens by date again on the way back from a project through the menu%s', async (_, prepare, stored) => {
    prepare()
    byProject([march], [], [oratorio])
    server.use(
      getGetProjectMockHandler(oratorio),
      getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
      getListLineUpMockHandler([]),
      getListAskedMockHandler([]),
      getListShortlistMockHandler([]),
      getListSectionsMockHandler([]),
    )
    const { router } = renderApp('/gatherings')
    await userEvent.click(await screen.findByRole('radio', { name: 'By date' }))
    expect(localStorage.getItem('adunata.gathering-order')).toBe(stored)
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } }))
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    await followDestination('Gatherings')
    expect(await screen.findByRole('heading', { level: 2, name: 'Upcoming' })).toBeTruthy()
    expect(chip('By date').getAttribute('aria-checked')).toBe('true')
  })

  it.each(['project', 'date'])('shows no choice and the list by date without a project, also when the device remembers %s', async (remembered) => {
    localStorage.setItem('adunata.gathering-order', remembered)
    byProject([march], [], [])
    renderApp('/gatherings')
    expect(await screen.findByRole('heading', { level: 2, name: 'Upcoming' })).toBeTruthy()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.queryByRole('heading', { level: 2, name: 'Current projects' })).toBeNull()
    expect(localStorage.getItem('adunata.gathering-order')).toBe(remembered)
  })

  it('shows a project without a gathering as a group with its link and leaves every gathering without a project', async () => {
    byProject([march], [autumn], [projectNamed(7, 'Weihnachtsoratorium')])
    renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    const head = within(current).getByRole('heading', { level: 3 })
    expect(head.textContent).toBe('WeihnachtsoratoriumNo gatherings yet')
    expect(within(head).getByRole('link').getAttribute('href')).toBe('/projects/7')
    expect(within(current).queryAllByRole('listitem')).toEqual([])
    expect(shownTitles(sectionOf('Without project'))).toEqual(['Rehearsal weekend in March', 'Autumn camp'])
    expect(screen.queryByRole('heading', { level: 2, name: 'Past projects' })).toBeNull()
    expect(deutsch('project-no-gatherings')).toBe('Noch keine Treffen')
  })

  it('shows the order and no card with a project and no gathering', async () => {
    byProject([], [], [projectNamed(7, 'Weihnachtsoratorium')])
    renderApp('/gatherings')
    expect(await screen.findByRole('radiogroup', { name: 'Order' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Current projects', 'Without project'])
    expect(sectionOf('Without project').textContent).toBe('Without projectNo upcoming gatherings.')
    expect(screen.getAllByRole('link', { name: 'Create gathering' })).toHaveLength(1)
  })

  it('keeps the order of the current projects and shows every row of eight groups', async () => {
    const names = ['B', 'A', 'D', 'C', 'E', 'F', 'G', 'H']
    const projects = names.map((name, index) => projectNamed(index + 1, name, { firstDay: '2027-03-12', lastDay: '2027-06-30', gatheringCount: 3 }))
    const gatherings = projects.flatMap(({ id }) =>
      [1, 2, 3].map((number) => changed(march, { id: id * 10 + number, title: `Gathering ${id}.${number}`, projectIds: [id] })),
    )
    byProject(gatherings, [], projects)
    renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    expect(groupHeads(current, 3)).toEqual(names)
    expect(within(current).getAllByRole('listitem')).toHaveLength(24)
  })

  it('shows the gatherings of a group by first day, past, cancelled and upcoming together', async () => {
    const ended: Gathering = { ...autumn, id: 21, title: 'Ended', start: { date: '2027-03-01' }, end: { date: '2027-03-02' }, projectIds: [7] }
    const cancelled: Gathering = { ...march, id: 22, title: 'Cancelled one', start: { date: '2027-03-20' }, end: { date: '2027-03-20' }, cancelled: true, projectIds: [7] }
    const later: Gathering = { ...march, id: 23, title: 'Later', start: { date: '2027-04-10' }, end: { date: '2027-04-10' }, projectIds: [7] }
    byProject([later, cancelled], [ended], [oratorio])
    renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    expect(within(current).getAllByRole('listitem').map((row) => within(row).getAllByRole('link')[0]!.textContent)).toEqual(['Ended', 'Cancelled one', 'Later'])
  })

  it('puts a gathering in two projects under both and names the other project', async () => {
    byProject([inBoth, inOratorio], [], [oratorio, passion])
    const { switchTo } = renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    const rows = within(current).getAllByRole('link', { name: march.title }).map((link) => link.closest('li')!)
    const alsoIn = rows.map((row) => within(row).getByText(/^also in/))
    expect(alsoIn.map((line) => line.textContent)).toEqual(['also in Passion', 'also in Weihnachtsoratorium'])
    expect(alsoIn[0]!.className).toContain('text-sm')
    expect(within(sectionOf('Without project')).getByText('No upcoming gatherings.')).toBeTruthy()
    switchTo('de')
    expect(alsoIn.map((line) => line.textContent)).toEqual(['auch im Projekt Passion', 'auch im Projekt Weihnachtsoratorium'])
  })

  it('names two other projects by name ignoring case, and all three by date', async () => {
    const passionLower = projectNamed(8, 'passion')
    const johannes = projectNamed(9, 'Johannes')
    byProject([{ ...march, projectIds: [7, 8, 9], projects: [named(johannes), named(passionLower), named(oratorio)] }], [], [oratorio, passionLower, johannes])
    const { switchTo } = renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    const alsoIn = within(within(current).getAllByRole('listitem')[0]!).getByText('also in Johannes and passion')
    switchTo('de')
    expect(alsoIn.textContent).toBe('auch in den Projekten Johannes und passion')
    switchTo('en')
    await userEvent.click(chip('By date'))
    const row = within(sectionOf('Upcoming')).getByRole('link', { name: march.title }).closest('li')!
    expect(within(row).getByText('Part of Johannes, passion, and Weihnachtsoratorium')).toBeTruthy()
    expect(row.textContent).not.toMatch(/also in/)
  })

  it('names the projects of a row by date below its places, without a link, and never in a group', async () => {
    const passion2028 = projectNamed(8, 'Passion 2028')
    const oratorio2027 = projectNamed(7, 'Weihnachtsoratorium 2027')
    byProject(
      [{ ...march, projectIds: [7, 8], projects: [named(passion2028), named(oratorio2027)] }, april],
      [{ ...autumn, projectIds: [8], projects: [named(passion2028)] }],
      [oratorio2027, passion2028],
    )
    const { container, switchTo } = renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    expect(current.textContent).not.toMatch(/Part of/)
    await userEvent.click(chip('By date'))
    const upcoming = within(sectionOf('Upcoming')).getByRole('link', { name: march.title }).closest('li')!
    const line = within(upcoming).getByText('Part of Passion 2028 and Weihnachtsoratorium 2027')
    expect(line.className).toContain('text-sm')
    expect(line.className).toContain('text-muted-foreground')
    expect(within(upcoming).getByText('Drübeck Abbey').compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(line).queryByRole('link')).toBeNull()
    expect(upcoming.textContent).not.toMatch(/also in/)
    const past = screen.getByRole('link', { name: autumn.title }).closest('li')!
    const pastLine = within(past).getByText('Part of Passion 2028')
    const without = screen.getByRole('link', { name: april.title }).closest('li')!
    expect(without.textContent).not.toMatch(/Part of/)
    expect(await violations(container)).toEqual([])
    switchTo('de')
    expect(line.textContent).toBe('Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027')
    expect(pastLine.textContent).toBe('Teil des Projekts Passion 2028')
  })

  it('shows the span next to the name in the head of a group', async () => {
    byProject([{ ...march, start: { date: '2026-12-04' }, end: { date: '2026-12-20' }, projectIds: [7] }], [], [{ ...oratorio, firstDay: '2026-12-04', lastDay: '2026-12-20' }])
    renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    const head = within(current).getByRole('heading', { level: 3 })
    expect(within(head).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/projects/7'])
    const span = within(head).getByText('Fri, December 4 – Sun, December 20, 2026')
    expect(span.className).toContain('text-muted-foreground')
    expect(head.className).toMatch(/flex-wrap/)
    expect(head.className).toContain('font-(--font-weight-title)')
    expect(within(head).getByRole('link').className).toMatch(/wrap-anywhere/)
  })

  it('shows "Without project" with upcoming rows, then "Past" in years with buttons inside an h4', async () => {
    byProject([march], [autumn, summer2025], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Without project' })
    const section = sectionOf('Without project')
    const past = within(section).getByRole('heading', { level: 3, name: 'Past' })
    expect(past.className).toMatch(/font-sans/)
    expect(past.className).toMatch(/font-semibold/)
    expect(within(section).getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['2026 1 gathering', '2025 1 gathering'])
    expect(within(section).getAllByRole('heading', { level: 4 })[0]!.querySelector('button[aria-expanded="true"]')).toBeTruthy()
    expect(shownTitles(section)).toEqual(['Rehearsal weekend in March', 'Autumn camp'])
  })

  it('reads "No upcoming gatherings." above "Past" when every gathering without a project has ended', async () => {
    byProject([], [autumn], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Without project' })
    const section = sectionOf('Without project')
    const none = within(section).getByText('No upcoming gatherings.')
    const past = within(section).getByRole('heading', { level: 3, name: 'Past' })
    expect(none.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('leaves out "Past" without a past gathering without a project', async () => {
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Without project' })
    expect(within(sectionOf('Without project')).queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('gives every past project an h4 with its link and counts the projects of a year', async () => {
    byProject([], [], [oratorio, pastProject(1, 'Sommer', '2026-07-01', '2026-07-02'), pastProject(2, 'Ostern', '2026-04-01', '2026-04-02'), pastProject(3, 'Herbst', '2025-10-01', '2025-10-02')])
    const { container } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Past projects' })
    const section = sectionOf('Past projects')
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['2026 2 projects', '2025 1 project'])
    await userEvent.click(yearTrigger(section, '2025'))
    const heads = within(section).getAllByRole('heading', { level: 4 })
    expect(heads.map((head) => within(head).getByRole('link').getAttribute('href'))).toEqual(['/projects/1', '/projects/2', '/projects/3'])
    expect(heads.every((head) => within(head).queryByRole('button') === null)).toBe(true)
    expect(heads[0]!.className).toContain('font-(--font-weight-title)')
    expect(await violations(container)).toEqual([])
    expect(deutsch('gatherings-projects-count', { count: 1 })).toBe('1 Projekt')
    expect(deutsch('gatherings-projects-count', { count: 2 })).toBe('2 Projekte')
  })

  it('files a past project over New Year in the year of its last day', async () => {
    const retreat: Gathering = { ...newYear, id: 40, projectIds: [5] }
    byProject([], [retreat, newYear], [oratorio, pastProject(5, 'Neujahr', '2025-12-30', '2026-01-02')])
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Past projects' })
    expect(within(sectionOf('Past projects')).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['2026 1 project'])
    expect(within(sectionOf('Without project')).getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['2025 1 gathering'])
  })

  it('shows eight years of 22 past projects with only the latest open', async () => {
    const projects = Array.from({ length: 22 }, (_, index) => {
      const year = 2026 - (index % 8)
      return pastProject(index + 1, `Project ${index + 1}`, `${year}-06-01`, `${year}-06-02`)
    }).toSorted((a, b) => b.lastDay!.localeCompare(a.lastDay!))
    const loose = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019].map((year) => changed(autumn, { id: year, title: `Loose ${year}`, start: { date: `${year}-03-01` }, end: { date: `${year}-03-01` } }))
    byProject([], loose, projects)
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Past projects' })
    const section = sectionOf('Past projects')
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent.slice(0, 4))).toEqual(['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019'])
    expect(openYears(section)).toEqual(['2026'])
    expect(within(sectionOf('Current projects')).getByText('No current projects.')).toBeTruthy()
    expect(deutsch('gatherings-no-current-projects')).toBe('Keine aktuellen Projekte.')
  })

  it('keeps the open years of each section apart', async () => {
    const pastIn2025 = pastProject(1, 'Sommer', '2025-07-01', '2025-07-02')
    const pastIn2024 = pastProject(2, 'Herbst', '2024-10-01', '2024-10-02')
    byProject([], [summer2025, autumn2024], [oratorio, pastIn2025, pastIn2024])
    const first = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Past projects' })
    await userEvent.click(yearTrigger(sectionOf('Past projects'), '2025'))
    first.unmount()
    renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Past projects' })
    expect(openYears(sectionOf('Past projects'))).toEqual([])
    expect(openYears(sectionOf('Without project'))).toEqual(['2025'])
    await userEvent.click(chip('By date'))
    expect(openYears(sectionOf('Past'))).toEqual(['2025'])
    expect(localStorage.getItem('adunata.past-project-years')).toBe('{"2025":false}')
    expect(localStorage.getItem('adunata.past-years-without-project')).toBeNull()
    expect(localStorage.getItem('adunata.past-years')).toBeNull()
  })

  it('moves the order with the arrow keys and leaves the choice with one Tab', async () => {
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    act(() => chip('By project').focus())
    await userEvent.keyboard('{ArrowRight>}')
    await waitFor(() => expect(chip('By date').getAttribute('aria-checked')).toBe('true'))
    await userEvent.keyboard('{/ArrowRight}')
    expect(document.activeElement).toBe(chip('By date'))
    expect(screen.getByRole('heading', { level: 2, name: 'Upcoming' })).toBeTruthy()
    await userEvent.tab()
    expect(document.activeElement).toBe(within(sectionOf('Current projects')).getByRole('link', { name: oratorio.name }))
  })

  it('keeps the focus on the choice after a click', async () => {
    localStorage.setItem('adunata.gathering-order', 'date')
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    await userEvent.click(chip('By project'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Current projects' })).toBeTruthy()
    expect(document.activeElement).toBe(chip('By project'))
  })

  it('puts the notice of a deletion above the choice in either order', async () => {
    byProject([march], [], [passion])
    const history = createMemoryHistory({ initialEntries: ['/gatherings/new'] })
    history.push('/gatherings', { deleted: 'Weihnachtsoratorium' })
    renderApp(history)
    const notice = await screen.findByText('Weihnachtsoratorium was deleted.')
    for (const order of ['By date', 'By project']) {
      await userEvent.click(chip(order))
      expect(notice.compareDocumentPosition(screen.getByRole('radiogroup', { name: 'Order' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('stands by project with only the latest years open when the storage fails', async () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(failingStorage)
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(failingStorage)
    try {
      byProject([], [summer2025, autumn2024], [oratorio, pastProject(1, 'Sommer', '2025-07-01', '2025-07-02'), pastProject(2, 'Herbst', '2024-10-01', '2024-10-02')])
      renderApp('/gatherings')
      await screen.findByRole('radiogroup', { name: 'Order' })
      expect(chip('By project').getAttribute('aria-checked')).toBe('true')
      expect(openYears(sectionOf('Past projects'))).toEqual(['2025'])
      expect(openYears(sectionOf('Without project'))).toEqual(['2025'])
      await userEvent.click(chip('By date'))
      expect(openYears(sectionOf('Past'))).toEqual(['2025'])
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })

  it('offers to create a project and a gathering in both orders', async () => {
    byProject([march], [], [oratorio])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    for (const order of ['By project', 'By date']) {
      await userEvent.click(chip(order))
      expect(screen.getByRole('link', { name: 'Create project' })).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Create gathering' })).toBeTruthy()
    }
    expect(deutsch('gatherings-create')).toBe('Treffen anlegen')
  })

  it('has German texts for the choice and the sections', () => {
    expect(['gatherings-order', 'gatherings-order-project', 'gatherings-order-date', 'gatherings-current-projects', 'gatherings-without-project', 'gatherings-past-projects', 'gatherings-past'].map((id) => deutsch(id))).toEqual([
      'Ordnen',
      'Nach Projekt',
      'Nach Datum',
      'Aktuelle Projekte',
      'Ohne Projekt',
      'Vergangene Projekte',
      'Vergangene',
    ])
  })
})

describe('current projects in the list by date', () => {
  beforeEach(() => {
    localStorage.setItem('adunata.gathering-order', 'date')
  })

  it('shows one row per current project above the gatherings, in the order of the response and without gatherings or past projects', async () => {
    const advent = projectNamed(10, 'Adventsmusik')
    const december = { ...oratorio, firstDay: '2026-12-04', lastDay: '2026-12-20' }
    byProject([{ ...march, projectIds: [8], projects: [named(passion)] }], [autumn], [advent, passion, december, pastProject(1, 'Sommer', '2025-07-01', '2025-07-02')])
    const { container } = renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Current projects', 'Upcoming', 'Past'])
    const rows = within(sectionOf('Current projects')).getAllByRole('listitem')
    expect(rows.map((row) => within(row).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]))).toEqual([
      [['Adventsmusik', '/projects/10']],
      [['Passion', '/projects/8']],
      [['Weihnachtsoratorium', '/projects/7']],
    ])
    const spans = ['No gatherings yet', 'Fri, March 12 – Sun, March 14, 2027', 'Fri, December 4 – Sun, December 20, 2026'].map((text, index) => within(rows[index]!).getByText(text))
    for (const span of spans) expect(span.className.split(' ')).toEqual(expect.arrayContaining(['text-sm', 'text-muted-foreground']))
    expect(await violations(container)).toEqual([])
  })

  it('leaves the section out when every project is past', async () => {
    byProject([march], [autumn], [pastProject(1, 'Sommer', '2025-07-01', '2025-07-02')])
    renderApp('/gatherings')
    await screen.findByRole('radiogroup', { name: 'Order' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Upcoming', 'Past'])
    expect(screen.queryByRole('link', { name: 'Sommer' })).toBeNull()
  })
})

describe('refused save of a gathering', () => {
  it.each([
    ['an ended gathering', () => refusal('gathering', 'ended'), 'This gathering has ended and can no longer change.', 'Dieses Treffen ist vorbei und lässt sich nicht mehr ändern.'],
    ['a deleted gathering', gone, 'This gathering no longer exists.', 'Dieses Treffen gibt es nicht mehr.'],
    ['a refusal without a reason', withoutReason, notAcceptedInForm, 'Adunata hat das nicht angenommen. Notiere deine Eingaben und lade die Seite neu, denn dabei gehen sie verloren.'],
  ])('names %s, returns the focus to "Save" and follows a switch of the language', async (_, answer, text, translated) => {
    signedIn()
    server.use(getGetGatheringMockHandler(march), http.put('*/api/gatherings/1', answer))
    const { switchTo } = renderApp('/gatherings/1/edit')
    const save = await screen.findByRole('button', { name: 'Save' })
    await userEvent.click(save)
    const alert = await screen.findByText(text)
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(save))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Rehearsal weekend in March')
    switchTo('de')
    expect(screen.getByText(translated)).toBeTruthy()
  })
})
