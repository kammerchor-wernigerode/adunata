// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getGetGatheringQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { DayOrTime, Gathering, GatheringInput } from '@/api/generated/model'
import type { Locale } from '@/l10n/bundle'
import { resultRendered } from '@/lib/resultRendered'
import { refusal } from '@/testing/answers'
import { renderApp, violations } from '@/testing/app'
import { emulateCoarsePointer } from '@/testing/fields'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { plain } from '@/testing/plain'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { instanceIn } from '@/testing/settings'

const server = setupApiServer(...notFoundAheadOfGathering)
const berlin = 'Europe/Berlin'
const helsinki = 'Europe/Helsinki'

const weekend: Gathering = {
  id: 1,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { dateTime: '2027-03-12T18:00:00+01:00', timeZone: berlin },
  end: { dateTime: '2027-03-14T15:00:00+01:00', timeZone: berlin },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}

const emptyOverview = { rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }

const start = () => screen.getByLabelText<HTMLInputElement>('Start (optional)')
const end = () => screen.getByLabelText<HTMLInputElement>('End (optional)')
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))
const otherZone = { name: 'Start or end in another time zone' }
const tick = () => screen.getByRole('checkbox', otherZone)
const zone = (name: 'start' | 'end') => screen.getByRole('button', { name: new RegExp(`^Time zone of the ${name}`) })
const errorOf = (field: HTMLElement) => (field.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)[0]

function enter(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 2, 1, 12) })
})

afterEach(() => {
  vi.useRealTimers()
})

function signedIn(timeZone = berlin) {
  server.use(
    getLegalLinksMockHandler({}),
    getListProjectsMockHandler([]),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    instanceIn(timeZone),
  )
}

function storing(refuse?: { field: string; code: string }) {
  const requests: GatheringInput[] = []
  const answer = async ({ request }: { request: Request }) => {
    const input = (await request.json()) as GatheringInput
    requests.push(input)
    if (refuse && requests.length === 1) return HttpResponse.json({ errors: [refuse] }, { status: 422 })
    const stored = { ...weekend, title: input.title, start: answered(input.start), end: answered(input.end) }
    return HttpResponse.json(stored, { status: request.method === 'POST' ? 201 : 200 })
  }
  server.use(http.post('*/api/gatherings', answer), http.put('*/api/gatherings/1', answer))
  return requests
}

function answered({ date, dateTime, timeZone }: GatheringInput['start']): DayOrTime {
  return dateTime && timeZone ? { dateTime: `${dateTime}+01:00`, timeZone } : { date: date ?? '' }
}

async function openNew(timeZone?: string) {
  emulateCoarsePointer()
  signedIn(timeZone)
  const rendered = renderApp('/gatherings/new')
  await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
  await userEvent.type(screen.getByRole('combobox', { name: 'Places (optional)' }), 'Drübeck Abbey')
  enter(screen.getByLabelText('First day'), '2027-03-12')
  enter(screen.getByLabelText('Last day'), '2027-03-12')
  return rendered
}

async function openStored(gathering: Gathering = weekend, timeZone?: string) {
  emulateCoarsePointer()
  signedIn(timeZone)
  server.use(getGetGatheringMockHandler(gathering))
  const rendered = renderApp('/gatherings/1/edit')
  await screen.findByLabelText('Start (optional)')
  return rendered
}

async function choose(name: 'start' | 'end', term: string, entry: RegExp) {
  await userEvent.click(zone(name))
  await userEvent.type(await screen.findByPlaceholderText('Search city, such as Helsinki'), term)
  await userEvent.click(screen.getByRole('option', { name: entry }))
}

describe('time fields in the form of a gathering', () => {
  it('start empty without a description and without a choice of time zones', async () => {
    const { container } = await openNew()
    expect([start().value, end().value]).toEqual(['', ''])
    for (const field of [start(), end()]) expect(field.hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByRole('checkbox', otherZone)).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('follow their day in the order of the focus', async () => {
    await openNew()
    screen.getByLabelText('First day').focus()
    for (const label of ['Start (optional)', 'Last day', 'End (optional)']) {
      await userEvent.tab()
      expect(document.activeElement).toBe(screen.getByLabelText(label))
    }
  })

  it('stay when the first day moves the last day', async () => {
    await openStored()
    enter(screen.getByLabelText('First day'), '2027-03-19')
    expect(screen.getByLabelText<HTMLInputElement>('Last day').value).toBe('2027-03-21')
    expect([start().value, end().value]).toEqual(['18:00', '15:00'])
  })

  it('save both times in the time zone of the instance without the tick and without an offset', async () => {
    const requests = storing()
    await openNew()
    enter(start(), '18:00')
    expect((await screen.findByRole('checkbox', otherZone)).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('checkbox', { ...otherZone, description: 'Without the tick, both are in Berlin time.' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Time zone/ })).toBeNull()
    enter(end(), '21:30')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(requests[0]).toMatchObject({ start: { dateTime: '2027-03-12T18:00:00', timeZone: berlin }, end: { dateTime: '2027-03-12T21:30:00', timeZone: berlin } })
  })

  it('save a stored gathering without times once both are cleared', async () => {
    const requests = storing()
    await openStored()
    enter(start(), '')
    enter(end(), '')
    server.use(getOverviewMockHandler(), getListInvitationsMockHandler([]), getListMembersMockHandler([]))
    await save()
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toMatchObject({ start: { date: '2027-03-12' }, end: { date: '2027-03-14' } })
  })
})

describe('other time zones', () => {
  it('show both fields below the tick, keep the focus and come back after the tick was removed', async () => {
    const requests = storing()
    await openNew()
    enter(start(), '18:00')
    enter(end(), '21:30')
    await userEvent.click(await screen.findByRole('checkbox', otherZone))
    expect(document.activeElement).toBe(tick())
    expect(zone('start').textContent).toBe('Berlin (UTC+1)')
    await choose('start', 'hel', /^Helsinki/)
    expect(document.activeElement).toBe(zone('start'))
    expect(zone('start').textContent).toBe('Helsinki (UTC+2)')
    expect(zone('end').textContent).toBe('Helsinki (UTC+2)')
    expect(screen.getByText('Time zone of the end set to Helsinki').getAttribute('role')).toBe('status')
    expect(start().value).toBe('18:00')
    await userEvent.click(tick())
    expect(screen.queryByRole('button', { name: /^Time zone/ })).toBeNull()
    await userEvent.click(tick())
    expect(zone('start').textContent).toBe('Helsinki (UTC+2)')
    await userEvent.click(tick())
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(requests[0]).toMatchObject({ start: { timeZone: berlin }, end: { timeZone: berlin } })
  })

  it('leave the end alone once it was chosen on its own', async () => {
    await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: 'Europe/Tallinn' } })
    await screen.findByRole('checkbox', { ...otherZone, checked: true })
    await choose('start', 'Europe/Hel', /^Helsinki/)
    expect(zone('end').textContent).toBe('Tallinn (UTC+2)')
  })

  it('are ticked for a stored zone that differs from the instance and show the offset of the chosen day', async () => {
    await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } })
    await screen.findByRole('checkbox', { ...otherZone, checked: true })
    expect([zone('start').textContent, zone('end').textContent]).toEqual(['Berlin (UTC+1)', 'Helsinki (UTC+2)'])
    enter(screen.getByLabelText('Last day'), '2027-07-05')
    expect(zone('end').textContent).toBe('Helsinki (UTC+3)')
  })

  it('are not ticked for a stored gathering in the zone of the instance', async () => {
    await openStored()
    expect(await screen.findByRole('checkbox', { ...otherZone, checked: false })).toBeTruthy()
  })

  it('stay with the times after save and add another', async () => {
    storing()
    await openNew()
    enter(start(), '18:00')
    enter(end(), '21:30')
    await userEvent.click(await screen.findByRole('checkbox', otherZone))
    await choose('start', 'UTC+2', /^Helsinki/)
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    const notice = (await screen.findByRole('link', { name: 'Rehearsal weekend' })).closest('p')
    expect(plain(notice?.textContent)).toBe('Rehearsal weekend, Fri, March 12, 2027, 18:00–21:30 (both Helsinki time) saved.')
    expect(screen.getByLabelText<HTMLInputElement>('First day').value).toBe('')
    expect([start().value, end().value]).toEqual(['18:00', '21:30'])
    expect(tick().getAttribute('aria-checked')).toBe('true')
    expect([zone('start').textContent, zone('end').textContent]).toEqual(['Helsinki (UTC+2)', 'Helsinki (UTC+2)'])
  })
})

describe('times that cannot be saved', () => {
  it.each([
    ['18:00', '', 'End (optional)', 'Enter the end too, or clear the start.'],
    ['', '18:00', 'Start (optional)', 'Enter the start too, or clear the end.'],
    ['18:00', '15:00', 'End (optional)', 'The end must lie after the start. Choose a later time or a later day.'],
  ])('%s to %s is refused at "%s"', async (from, to, label, text) => {
    const requests = storing()
    const { container } = await openNew()
    enter(start(), from)
    enter(end(), to)
    await screen.findByRole('checkbox', otherZone)
    await save()
    const refused = screen.getByLabelText(label)
    await waitFor(() => expect(document.activeElement).toBe(refused))
    expect(refused.getAttribute('aria-describedby')?.split(' ')).toHaveLength(1)
    expect(errorOf(refused)).toBe(text)
    expect(screen.getByLabelText(label === 'End (optional)' ? 'Start (optional)' : 'End (optional)').getAttribute('aria-invalid')).toBeNull()
    expect(requests).toEqual([])
    expect(await violations(container)).toEqual([])
  })

  it('a half-typed time is named and not taken for an empty one', async () => {
    const requests = storing()
    await openNew()
    enter(start(), '18:00')
    await screen.findByRole('checkbox', otherZone)
    Object.defineProperty(end(), 'validity', { value: { badInput: true } })
    await save()
    await waitFor(() => expect(document.activeElement).toBe(end()))
    expect(errorOf(end())).toBe('Enter the full time, such as 18:00.')
    expect(requests).toEqual([])
  })

  it('the advice of a message removes it', async () => {
    await openNew()
    enter(start(), '18:00')
    await screen.findByRole('checkbox', otherZone)
    await save()
    await screen.findByText('Enter the end too, or clear the start.')
    enter(start(), '')
    await waitFor(() => expect(screen.queryByText('Enter the end too, or clear the start.')).toBeNull())
  })

  it('the message about the order stays until the end lies after the start', async () => {
    await openNew()
    enter(start(), '18:00')
    enter(end(), '15:00')
    await save()
    const text = 'The end must lie after the start. Choose a later time or a later day.'
    await screen.findByText(text)
    enter(end(), '16:00')
    await act(resultRendered)
    expect(screen.getByText(text)).toBeTruthy()
    enter(start(), '12:00')
    await waitFor(() => expect(screen.queryByText(text)).toBeNull())
    expect([start().ariaRequired, end().ariaRequired]).toEqual(['true', 'true'])
  })

  it('the message about the order comes back when a corrected time is still too late', async () => {
    await openNew()
    enter(start(), '18:00')
    enter(end(), '15:00')
    await save()
    const text = 'The end must lie after the start. Choose a later time or a later day.'
    await screen.findByText(text)
    enter(start(), '')
    await waitFor(() => expect(screen.queryByText(text)).toBeNull())
    enter(start(), '17:00')
    expect(await screen.findByText(text)).toBeTruthy()
  })

  it('a message that came up while typing goes away with the other time', async () => {
    await openNew()
    await userEvent.clear(screen.getByLabelText('Title'))
    await save()
    await waitFor(() => expect(screen.getByLabelText('Title').ariaInvalid).toBe('true'))
    enter(start(), '18:00')
    await screen.findByRole('checkbox', otherZone)
    enter(end(), '15:00')
    const text = 'The end must lie after the start. Choose a later time or a later day.'
    await screen.findByText(text)
    enter(start(), '12:00')
    await waitFor(() => expect(screen.queryByText(text)).toBeNull())
  })

  it('a start entered after a refused title leaves the empty end without a message', async () => {
    await openNew()
    await userEvent.clear(screen.getByLabelText('Title'))
    await save()
    await waitFor(() => expect(screen.getByLabelText('Title').ariaInvalid).toBe('true'))
    enter(start(), '18:00')
    await act(resultRendered)
    expect(end().getAttribute('aria-invalid')).toBeNull()
    expect(end().ariaRequired).toBe('true')
  })

  it('the order in two time zones is compared as moments and another zone removes the message', async () => {
    const requests = storing()
    await openStored({ ...weekend, start: { dateTime: '2027-03-12T18:00:00+00:00', timeZone: 'Europe/Lisbon' }, end: { dateTime: '2027-03-12T18:30:00+01:00', timeZone: berlin } })
    await screen.findByRole('checkbox', { ...otherZone, checked: true })
    const text = 'With these time zones the end does not lie after the start. Check the times and the time zones.'
    for (const change of [() => choose('start', 'hel', /^Helsinki/), () => userEvent.click(tick()), async () => enter(end(), '23:00')]) {
      await save()
      await screen.findByText(text)
      await change()
      await waitFor(() => expect(screen.queryByText(text)).toBeNull())
      if (zoneShown()) await choose('start', 'lisbon', /^Lisbon/)
      else await userEvent.click(tick())
    }
    expect(requests).toEqual([])
  })

  it('a zone that the server refuses is named at its own field', async () => {
    storing({ field: 'end', code: 'unknownTimeZone' })
    await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } })
    await screen.findByRole('checkbox', { ...otherZone, checked: true })
    await save()
    await waitFor(() => expect(document.activeElement).toBe(zone('end')))
    expect(errorOf(zone('end'))).toBe('Adunata does not know this time zone. Choose another one.')
    expect(zone('start').getAttribute('aria-invalid')).toBeNull()
    await choose('end', 'tallinn', /^Tallinn/)
    expect(screen.queryByText('Adunata does not know this time zone. Choose another one.')).toBeNull()
  })

  it('an instance in a zone that the browser lacks leaves the order to the server', async () => {
    const requests = storing({ field: 'end', code: 'notAfterStart' })
    await openNew('Europe/Wernigerode')
    enter(start(), '18:00')
    enter(end(), '15:00')
    await userEvent.click(await screen.findByRole('checkbox', otherZone))
    expect(zone('start').textContent).toBe('Wernigerode')
    await save()
    await screen.findByText('The end must lie after the start. Choose a later time or a later day.')
    expect(requests).toHaveLength(1)
  })

  it('no times are sent while the time zone of the instance is unknown', async () => {
    const requests = storing()
    await openNew()
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    enter(start(), '18:00')
    enter(end(), '21:30')
    await save()
    await screen.findByText('Adunata did not answer. Try again in a moment.')
    expect(requests).toEqual([])
  })

  it('missing values are named although the time zone of the instance does not load', async () => {
    emulateCoarsePointer()
    signedIn()
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    enter(await screen.findByLabelText('Start (optional)'), '18:00')
    await save()
    await waitFor(() => expect(errorOf(end())).toBe('Enter the end too, or clear the start.'))
    expect(screen.getByLabelText('Title').getAttribute('aria-invalid')).toBe('true')
  })

  it('a refused zone does not block the next save without the tick', async () => {
    const requests = storing({ field: 'end', code: 'unknownTimeZone' })
    await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } })
    await screen.findByRole('checkbox', { ...otherZone, checked: true })
    await save()
    await waitFor(() => expect(errorOf(zone('end'))).toMatch(/^Adunata does not know this time zone/))
    await userEvent.click(tick())
    await save()
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[1]?.end).toEqual({ dateTime: '2027-03-14T15:00:00', timeZone: berlin })
  })

  it('a zone changed by someone else does not move the entered times', async () => {
    const abroad = { ...weekend, start: { dateTime: '2027-03-12T18:00:00+02:00', timeZone: helsinki }, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } }
    const { queryClient } = await openStored(abroad)
    await waitFor(() => expect(tick().getAttribute('aria-checked')).toBe('true'))
    server.use(getGetGatheringMockHandler(weekend))
    await act(() => queryClient.refetchQueries({ queryKey: getGetGatheringQueryKey(1) }))
    expect(tick().getAttribute('aria-checked')).toBe('true')
    const requests = storing()
    await save()
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.start).toEqual({ dateTime: '2027-03-12T18:00:00', timeZone: helsinki })
  })
})

function zoneShown() {
  return screen.queryByRole('button', { name: /^Time zone of the start/ }) !== null
}

const entries = () => screen.queryAllByRole('option').map((option) => option.textContent)

async function openList(timeZone?: string, locale?: Locale) {
  emulateCoarsePointer()
  signedIn(timeZone)
  server.use(getGetGatheringMockHandler({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } }))
  renderApp('/gatherings/1/edit', locale)
  const german = locale === 'de'
  const button = await screen.findByRole('button', { name: german ? 'Zeitzone des Endes Helsinki (UTC+2)' : 'Time zone of the end Helsinki (UTC+2)' })
  await userEvent.click(button)
  const search = await screen.findByRole('combobox', { name: german ? 'Zeitzone suchen' : 'Search time zone' })
  return { button, search }
}

describe('field for a time zone', () => {
  it('opens a list with a search that starts with the zone of the instance and marks the chosen one', async () => {
    const { search } = await openList()
    expect(document.activeElement).toBe(search)
    expect(entries()[0]).toBe('BerlinEurope/Berlin, UTC+1Time zone of the instance')
    expect(entries().filter((entry) => entry.startsWith('Berlin'))).toHaveLength(1)
    expect(screen.getByRole('option', { selected: true }).textContent).toBe('HelsinkiEurope/Helsinki, UTC+2')
  })

  it.each(['hel', 'Europe/Hel', 'UTC+2'])('finds Helsinki with "%s"', async (term) => {
    const { search } = await openList()
    await userEvent.type(search, term)
    expect(entries()).toContain('HelsinkiEurope/Helsinki, UTC+2')
    expect(entries().length).toBeLessThan(100)
  })

  it('finds a city by its German name', async () => {
    const { search } = await openList(undefined, 'de')
    await userEvent.type(search, 'Prag')
    expect(entries()).toEqual(['PragEurope/Prague, UTC+1'])
  })

  it('says when nothing matches', async () => {
    const { search } = await openList()
    await userEvent.type(search, 'xyz')
    expect(entries()).toEqual([])
    expect(screen.getByText('No time zone matches “xyz”. Try a larger city in the same country.')).toBeTruthy()
  })

  it('names a city once although the browser knows it by an old name', async () => {
    const browserZones = vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Asia/Calcutta', berlin, 'Europe/Kiev'])
    await openStored({ ...weekend, start: { dateTime: '2027-03-12T18:00:00+02:00', timeZone: 'Europe/Kyiv' } }, 'Asia/Kolkata')
    await userEvent.click(await screen.findByRole('button', { name: /^Time zone of the end/ }))
    expect((await screen.findAllByRole('option')).map((entry) => entry.getAttribute('data-value'))).toEqual(['Asia/Kolkata', berlin, 'Europe/Kyiv'])
    browserZones.mockRestore()
  })

  it('leaves out names whose sign is the reverse of their offset', async () => {
    const browserZones = vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue([berlin, helsinki, 'Etc/GMT+2', 'EST5EDT', 'US/Central'])
    await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } })
    await userEvent.click(await screen.findByRole('button', { name: /^Time zone of the end/ }))
    expect((await screen.findAllByRole('option')).map((entry) => entry.getAttribute('data-value'))).toEqual([berlin, helsinki])
    browserZones.mockRestore()
  })

  it('is used with the keyboard and closes without a change on Escape', async () => {
    const { button, search } = await openList()
    await userEvent.keyboard('{ArrowDown}{Escape}')
    await waitFor(() => expect(search.isConnected).toBe(false))
    expect(document.activeElement).toBe(button)
    expect(button.textContent).toBe('Helsinki (UTC+2)')
    await userEvent.keyboard('{Enter}')
    await userEvent.type(await screen.findByRole('combobox', { name: 'Search time zone' }), 'tall')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(button.textContent).toBe('Tallinn (UTC+2)'))
    expect(document.activeElement).toBe(button)
  })

  it('always lists the zones of the instance and of both fields that the browser does not list', async () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Europe/Rome'])
    await openList('UTC')
    expect(entries()).toEqual(['UTCUTC, UTC+0Time zone of the instance', 'BerlinEurope/Berlin, UTC+1', 'HelsinkiEurope/Helsinki, UTC+2', 'RomeEurope/Rome, UTC+1'])
    vi.restoreAllMocks()
  })
})

describe('times on the pages of a gathering', () => {
  const withDays: Gathering = { ...weekend, id: 2, title: 'Picnic', start: { date: '2027-04-10' }, end: { date: '2027-04-10' } }
  const counts = pendingInvitations(0)

  it.each([
    ['en', 'Fri 18:00 to Sun 15:00'],
    ['de', 'Fr., 18:00 bis So., 15:00'],
  ] as const)('stand below the places in a row of the list in %s and only where there are times', async (locale, times) => {
    signedIn()
    server.use(getListGatheringsMockHandler({ upcoming: [{ gathering: weekend, counts }, { gathering: withDays, counts }], past: [], projects: [] }))
    renderApp('/gatherings', locale)
    const row = (await screen.findByRole('link', { name: 'Rehearsal weekend' })).closest('li')!
    await waitFor(() => expect(plain(within(row).getByText('Drübeck Abbey').nextElementSibling?.textContent)).toBe(times))
    const other = screen.getByRole('link', { name: 'Picnic' }).closest('li')!
    expect(within(other).getByText('Drübeck Abbey').nextElementSibling).toBeNull()
  })

  it.each([
    [weekend, 'Fri 18:00 to Sun 15:00', false],
    [{ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } }, 'Fri 18:00 (Berlin time) to Sun 15:00 (Helsinki time)', false],
    [{ ...weekend, cancelled: true }, 'Fri 18:00 to Sun 15:00', true],
  ] as const)('stand directly below the day strip of the overview', async (gathering, times, muted) => {
    signedIn()
    server.use(
      getGetGatheringMockHandler({ ...gathering, projects: [{ id: 7, name: 'Passion' }] }),
      getOverviewMockHandler(emptyOverview),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
    )
    renderApp('/gatherings/1')
    const strip = await screen.findByRole('img', { name: /March 12/ })
    await waitFor(() => expect(plain(strip.nextElementSibling?.textContent)).toBe(times))
    expect(strip.nextElementSibling?.classList.contains('text-muted-foreground')).toBe(muted)
    expect(strip.nextElementSibling?.nextElementSibling?.textContent).toBe('Part of Passion')
  })
})

describe('days and places that are not fixed yet on the pages of organizers', () => {
  const days = { start: { date: '2027-03-12' }, end: { date: '2027-03-14' } }
  const marked: Gathering = { ...weekend, places: ['Hannover', 'Celle'], placesProbable: true, daysProbable: true }

  it.each([
    ['en', marked, 'Probably Hannover and Celle', 'Probably Fri 18:00 to Sun 15:00'],
    ['de', marked, 'Voraussichtlich Hannover und Celle', 'Voraussichtlich Fr., 18:00 bis So., 15:00'],
    ['en', { ...marked, ...days }, 'Probably Hannover and Celle', 'Probably March 12 to 14'],
    ['de', { ...marked, ...days }, 'Voraussichtlich Hannover und Celle', 'Voraussichtlich 12. bis 14. März'],
  ] as const)('stand with the mark in a row of the list in %s', async (locale, gathering, places, line) => {
    signedIn()
    server.use(getListGatheringsMockHandler({ upcoming: [{ gathering, counts: pendingInvitations(0) }], past: [], projects: [] }))
    renderApp('/gatherings', locale)
    const row = (await screen.findByRole('link', { name: 'Rehearsal weekend' })).closest('li')!
    await waitFor(() => expect(plain(within(row).getByText(places).nextElementSibling?.textContent)).toBe(line))
  })

  it('show the places after the month and the days below the strip on the overview', async () => {
    signedIn()
    server.use(
      getGetGatheringMockHandler({ ...marked, ...days }),
      getOverviewMockHandler(emptyOverview),
      getListInvitationsMockHandler([]),
      getListMembersMockHandler([]),
    )
    renderApp('/gatherings/1')
    expect(await screen.findByText('March 2027, probably Hannover and Celle')).toBeTruthy()
    const strip = screen.getByRole('img', { name: /^Friday, March 12/ })
    expect(plain(strip.nextElementSibling?.textContent)).toBe('Probably March 12 to 14')
  })

  it.each([
    ['en', 'Probably Fri, March 12 – Sun, March 14, 2027'],
    ['de', 'Voraussichtlich Fr., 12. – So., 14. März 2027'],
  ] as const)('start the line below the heading of the line-up in %s', async (locale, line) => {
    signedIn()
    server.use(getGetGatheringMockHandler({ ...marked, ...days, projectIds: [7], projects: [{ id: 7, name: 'Passion' }] }), getListInvitationsMockHandler([]), getListMembersMockHandler([]), getListLineUpAtMockHandler([]), getListSectionsMockHandler([]))
    renderApp('/gatherings/1/line-up', locale)
    const heading = await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(plain(heading.parentElement?.textContent)).toContain(line))
  })

  it.each([
    ['en', 'Rehearsal weekend, probably Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00 saved.'],
    ['de', 'Rehearsal weekend, voraussichtlich Fr., 12. März, 18:00 – So., 14. März 2027, 15:00 gespeichert.'],
  ] as const)('keep a small letter within the notice after a save in %s', async (locale, text) => {
    emulateCoarsePointer()
    signedIn()
    server.use(
      getGetGatheringMockHandler(marked),
      http.put('*/api/gatherings/1', () => HttpResponse.json(marked)),
      getListGatheringsMockHandler({ upcoming: [{ gathering: marked, counts: pendingInvitations(0) }], past: [], projects: [] }),
    )
    renderApp('/gatherings', locale)
    const row = (await screen.findByRole('link', { name: 'Rehearsal weekend' })).closest('li')!
    await userEvent.click(within(row).getByRole('link', { name: /Rehearsal weekend.+|.+Rehearsal weekend/ }))
    await userEvent.click(await screen.findByRole('button', { name: locale === 'de' ? 'Speichern' : 'Save' }))
    await waitFor(() => expect(plain(document.querySelector('[data-slot="alert"]')?.textContent)).toBe(text))
  })
})

describe('refused times of a gathering', () => {
  it('names an end that is not after the start with the text for one or for two time zones', async () => {
    const { switchTo } = await openStored({ ...weekend, end: { dateTime: '2027-03-14T15:00:00+02:00', timeZone: helsinki } })
    server.use(http.put('*/api/gatherings/1', () => refusal('end', 'notAfterStart')))
    await save()
    await waitFor(() => expect(document.activeElement).toBe(end()))
    expect(errorOf(end())).toBe('With these time zones the end does not lie after the start. Check the times and the time zones.')
    const field = end()
    switchTo('de')
    expect(errorOf(field)).toMatch(/^Mit diesen Zeitzonen/)
  })

  it('names the zone that the end follows in the language chosen afterwards', async () => {
    const { switchTo } = await openNew()
    enter(start(), '18:00')
    enter(end(), '20:00')
    await userEvent.click(await screen.findByRole('checkbox', otherZone))
    await choose('start', 'Athen', /Athens/)
    const status = await screen.findByText('Time zone of the end set to Athens')
    switchTo('de')
    expect(status.textContent).toBe('Zeitzone des Endes auf Athen gesetzt')
  })
})
