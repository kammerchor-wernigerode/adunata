// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type RequestHandler } from 'msw'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { rememberedPage } from '@/access/pageAfterSignIn'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { getGetGatheringQueryOptions, getOverviewQueryKey, getOverviewQueryOptions } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListAskedMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectGatheringsMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
  getOverviewMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, Overview, OverviewRow, Totals } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { LocalizationContext, type Translate } from '@/l10n/translate'
import { carSummary } from '@/routes/_organizer/gatherings/$gatheringId/-car'
import { createQueryClient } from '@/lib/queryClient'
import { createAppRouter } from '@/router'
import { failedText, failure, gone, refusal } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, openQuestion, pressWithFocusOnBody, recordAlerts, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { refuseBrowserStorage } from '@/testing/browserHistory'
import { chooseOption, emulateCoarsePointer, openSelect } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, labelOf, reduceMotion, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { reloadStores } from '@/testing/stores'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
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
const base: OverviewRow = {
  invitationId: 1,
  firstName: 'Anna',
  lastName: 'Becker',
  status: 'accepted',
  arrival: null,
  departure: null,
  beds: 'need',
  bedCount: 1,
  car: 'drive',
  freeSeats: 3,
  comment: null,
  changedBy: 'member',
  changedAt: '2027-02-20T08:30:00Z',
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: false,
  notifiable: false,
  mail: 'sent',
}
const invitationTo = (name: string): [string, string] => [`Send invitation to ${name}`, 'Send invitation']
const cancellationTo = (name: string): [string, string] => [`Send cancellation to ${name}`, 'Send cancellation']
const silent = { beds: null, bedCount: null, car: null, freeSeats: null }
const rows: OverviewRow[] = [
  base,
  { ...base, invitationId: 2, firstName: 'Ben', lastName: 'Kraus', beds: 'need', bedCount: 1, freeSeats: 0, arrival: '2027-03-12T18:00', departure: '2027-03-14T15:00' },
  { ...base, invitationId: 3, firstName: 'Lena', lastName: 'Wolf', beds: 'offer', bedCount: 3, car: 'none', freeSeats: null, comment: 'Brings scores for the altos', arrival: '2027-03-11T18:00', outsideSpan: true },
  { ...base, ...silent, invitationId: 4, firstName: 'Moritz', lastName: 'Lange', status: 'declined', comment: 'Holiday' },
  { ...base, ...silent, invitationId: 5, firstName: 'Sophie', lastName: 'Graf', status: 'pending', changedBy: null, changedAt: null, remindable: true, mail: 'failed' },
]

function totalsOf(shown: OverviewRow[]): Totals {
  const sum = (test: (row: OverviewRow) => boolean, value: (row: OverviewRow) => number = () => 1) =>
    shown.filter(test).reduce((total, row) => total + value(row), 0)
  return {
    accepted: sum((row) => row.status === 'accepted'),
    tentative: sum((row) => row.status === 'tentative'),
    declined: sum((row) => row.status === 'declined'),
    pending: sum((row) => row.status === 'pending'),
    bedsNeeded: sum((row) => row.beds === 'need', (row) => row.bedCount ?? 0),
    bedsOffered: sum((row) => row.beds === 'offer', (row) => row.bedCount ?? 0),
    cars: sum((row) => row.car === 'drive'),
    freeSeats: sum((row) => row.car === 'drive', (row) => row.freeSeats ?? 0),
    rides: sum((row) => row.car === 'ride'),
  }
}

function overviewOf(shown: OverviewRow[]): Overview {
  return { rows: shown, totals: totalsOf(shown), sections: [], cancellationMails: 0, leftToInvite: 0 }
}

const overview = overviewOf(rows)

function organizerHandlers(gathering: Gathering = weekend, shown: Overview = overview) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringMockHandler(gathering),
    getListMembersMockHandler([]),
    getListInvitationsMockHandler([]),
    getListLineUpAtMockHandler([]),
    getListSectionsMockHandler([]),
    getOverviewMockHandler(shown),
  )
}

function organizerPage(gathering: Gathering = weekend, shown: Overview = overview) {
  organizerHandlers(gathering, shown)
  return renderApp('/gatherings/5')
}

function recordInvitationRequests(status: number): string[] {
  const sent: string[] = []
  server.use(
    http.post('*/api/invitations/:id/:action', ({ request }) => {
      sent.push(new URL(request.url).pathname)
      return status === 204 ? new HttpResponse(null, { status }) : HttpResponse.json({ errors: [] }, { status })
    }),
  )
  return sent
}

function names(): string[] {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.closest('main') && !item.closest('[data-slot=staffing]'))
    .map((item) => within(item).getAllByRole('link')[0]!.textContent)
}

async function rowOf(name: string): Promise<HTMLElement> {
  return (await screen.findByRole('link', { name })).closest('li')!
}

function summary(): HTMLElement {
  return screen.getByRole('region', { name: 'Responses' })
}

function count(): string {
  return screen.getAllByRole('status').find((status) => /invitation/.test(status.textContent))!.textContent
}

describe('head of the overview', () => {
  it('shows place with month and year, title and day strip on the page colour, in this order', async () => {
    organizerPage()
    const title = await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const place = screen.getByText('Drübeck Abbey, March 2027')
    const strip = screen.getByRole('img', { name: /Friday, March 12.*Sunday, March 14, 2027/ })
    expect(place.className).toContain('italic')
    expect(place.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(title.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(title.closest('section')).toBeNull()
    expect(strip.closest('section')).toBeNull()
    expect(screen.getByRole('link', { name: 'Edit gathering' })).toBeTruthy()
  })

  it('shows only month and year above the title of a gathering without a place', async () => {
    organizerPage({ ...weekend, places: [] })
    const title = await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const line = screen.getByText('March 2027')
    expect(line.className).toContain('italic')
    expect(line.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows a cancelled gathering with a dashed day strip and its line', async () => {
    organizerPage({ ...weekend, cancelled: true })
    expect(await screen.findByText('Cancelled')).toBeTruthy()
    expect(screen.getByRole('img', { name: /March 12/ }).className).toContain('border-dashed')
    expect(screen.queryByRole('link', { name: 'Edit gathering' })).toBeNull()
  })

  it.each<[string, Partial<Gathering>, string]>([
    ['cancelled', { cancelled: true }, 'Invitations'],
    ['ended', { begun: true, ended: true, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }, 'At this gathering'],
  ])('says only that nobody is at a gathering without invitations that is %s', async (_, closed, heading) => {
    const { container } = organizerPage({ ...weekend, ...closed }, { ...overviewOf([]), sections: [{ id: 1, name: 'Alto' }] })
    expect((await screen.findByText(/^Nobody (was invited|is at this gathering|matches the filters)\.$/)).textContent).toBe('Nobody is at this gathering.')
    expect(deutsch('overview-closed-nobody')).toBe('Niemand ist an diesem Treffen.')
    expect(screen.queryByRole('heading', { level: 2, name: heading })).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete gathering' })).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset search and filters' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Download CSV' })).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('says that an ended gathering is over and offers no action on it', async () => {
    const { container } = organizerPage({ ...weekend, begun: true, ended: true })
    expect(await screen.findByText('This gathering is over.')).toBeTruthy()
    await rowOf('Sophie Graf')
    for (const name of [/Edit gathering/, /Invite/, /Remind/, /^Send/, /Cancel gathering/]) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Edit gathering' })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('gathering-ended')).toBe('Das Treffen ist vorbei.')
  })
})

function partOf(): HTMLElement {
  return screen.getByText((_, element) => element?.tagName === 'P' && element.textContent.startsWith('Part of '))
}

function germanPage(gathering: Gathering) {
  reloadStores()
  organizerHandlers(gathering)
  const queryClient = createQueryClient()
  onTestFinished(async () => {
    await queryClient.cancelQueries()
    queryClient.clear()
  })
  const router = createAppRouter(queryClient, createMemoryHistory({ initialEntries: ['/gatherings/5'] }))
  return render(
    <QueryClientProvider client={queryClient}>
      <LocalizationContext.Provider value={{ locale: 'de', chosenLocale: 'de', localeFailed: false, translate: deutsch, setLocale: () => {} }}>
        <RouterProvider router={router} />
      </LocalizationContext.Provider>
    </QueryClientProvider>,
  )
}

describe('projects in the head of the overview', () => {
  const passion = { id: 8, name: 'Passion 2028' }
  const oratorio = { id: 7, name: 'Weihnachtsoratorium 2027' }

  it('links each project below the day strip, with "Part of" and the words between the names as text', async () => {
    const { container } = organizerPage({ ...weekend, projects: [passion, oratorio], lastDayToAnswer: '2027-03-01', description: 'We rehearse.' })
    const strip = await screen.findByRole('img', { name: /March 12/ })
    const line = partOf()
    expect(line.textContent).toBe('Part of Passion 2028 and Weihnachtsoratorium 2027')
    expect(line.className).toContain('text-sm')
    expect(line.className).toContain('text-muted-foreground')
    expect(line.className).toContain('wrap-anywhere')
    expect(strip.nextElementSibling).toBe(line)
    expect(line.compareDocumentPosition(screen.getByText(/Last day to answer/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.compareDocumentPosition(screen.getByText('We rehearse.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const links = within(line).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Passion 2028', '/projects/8'],
      ['Weihnachtsoratorium 2027', '/projects/7'],
    ])
    expect(links.every((link) => link.className.includes('font-medium'))).toBe(true)
    expect([...line.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent)).toEqual(['Part of ', ' and '])
    expect(await violations(container)).toEqual([])
  })

  it('names one project and three projects joined as places are joined', async () => {
    organizerPage({ ...weekend, projects: [oratorio] })
    await screen.findByRole('img', { name: /March 12/ })
    expect(partOf().textContent).toBe('Part of Weihnachtsoratorium 2027')
    cleanup()
    organizerPage({ ...weekend, projects: ['A', 'B', 'C'].map((name, index) => ({ id: index + 1, name })) })
    await screen.findByRole('img', { name: /March 12/ })
    expect(partOf().textContent).toBe('Part of A, B, and C')
    expect(within(partOf()).getAllByRole('link').map((link) => link.textContent)).toEqual(['A', 'B', 'C'])
  })

  it.each([
    [[oratorio], 'Teil des Projekts Weihnachtsoratorium 2027'],
    [[passion, oratorio], 'Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027'],
    [['A', 'B', 'C'].map((name, index) => ({ id: index + 1, name })), 'Teil der Projekte A, B und C'],
  ])('reads in German %#', async (projects, text) => {
    germanPage({ ...weekend, projects })
    const line = await screen.findByText((_, element) => element?.tagName === 'P' && element.textContent.startsWith('Teil de'))
    expect(line.textContent).toBe(text)
    expect(within(line).getAllByRole('link')).toHaveLength(projects.length)
  })

  it.each([
    ['cancelled', { ...weekend, cancelled: true }],
    ['ended', { ...weekend, begun: true, ended: true }],
  ])('shows the line on a %s gathering', async (_, gathering) => {
    organizerPage({ ...gathering, projects: [passion] })
    await screen.findByRole('img', { name: /March 12/ })
    expect(partOf().textContent).toBe('Part of Passion 2028')
    expect(within(partOf()).getByRole('link', { name: 'Passion 2028' }).getAttribute('href')).toBe('/projects/8')
  })

  it('shows no line without a project', async () => {
    organizerPage({ ...weekend, cancelled: true })
    const strip = await screen.findByRole('img', { name: /March 12/ })
    expect(screen.queryByText(/Part of/)).toBeNull()
    expect(strip.nextElementSibling?.textContent).toBe('Cancelled')
  })
})

describe('summary of the overview', () => {
  const fourteen: OverviewRow[] = [
    ...Array.from({ length: 5 }, (_, index) => ({ ...base, ...silent, invitationId: 10 + index, firstName: `A${index}` })),
    ...Array.from({ length: 2 }, (_, index) => ({ ...base, ...silent, invitationId: 20 + index, firstName: `T${index}`, status: 'tentative' as const })),
    ...Array.from({ length: 2 }, (_, index) => ({ ...base, ...silent, invitationId: 30 + index, firstName: `D${index}`, status: 'declined' as const })),
    ...Array.from({ length: 5 }, (_, index) => ({ ...base, ...silent, invitationId: 40 + index, firstName: `P${index}`, status: 'pending' as const })),
  ]

  it('names how many answered and the count per status, next to a hidden tally bar', async () => {
    const { container } = organizerPage(weekend, overviewOf(fourteen))
    expect(await screen.findByRole('heading', { level: 2, name: '9 of 14 have answered' })).toBeTruthy()
    expect(summary().textContent).toContain('5 Accepted2 Tentative2 Declined5 Pending')
    const bar = container.querySelector('[data-slot="tally-bar"]')!
    expect(bar.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('[class*="grid-cols-[repeat(auto-fit"]')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('overview-answered', { answered: 9, total: 14 })).toBe('9 von 14 haben geantwortet')
    expect(['accepted', 'tentative', 'declined', 'pending'].map((status) => deutsch(`overview-total-${status}`))).toEqual(['Zusagen', 'Vorläufig', 'Absagen', 'Offen'])
  })

  const beds: OverviewRow[] = [
    { ...base, invitationId: 1, firstName: 'Anna', lastName: 'Bergmann', car: 'none', freeSeats: null },
    { ...base, invitationId: 2, firstName: 'Tobias', lastName: 'Fuchs', status: 'tentative', car: 'none', freeSeats: null },
    { ...base, invitationId: 3, firstName: 'Friedrich', lastName: 'Dornbusch', bedCount: 2, car: 'none', freeSeats: null },
    { ...base, invitationId: 4, firstName: 'Jonas', lastName: 'Albrecht', beds: 'offer', bedCount: 3 },
    { ...base, ...silent, invitationId: 5, firstName: 'Lea', lastName: 'Ehrlich', car: 'none' },
  ]

  it('names people and beds with the same numbers as the chip and the rows', async () => {
    organizerPage(weekend, overviewOf(beds))
    await screen.findByText(/3 people need 4 beds, one person offers 3\./)
    await openFilters()
    expect(screen.getByRole('button', { name: 'One bed is missing.' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Needs beds 3' })).toBeTruthy()
    expect(beds.filter((row) => row.beds === 'need').reduce((total, row) => total + (row.bedCount ?? 0), 0)).toBe(totalsOf(beds).bedsNeeded)
    const details = await Promise.all(['Anna Bergmann', 'Tobias Fuchs', 'Friedrich Dornbusch'].map(async (name) => (await rowOf(name)).textContent))
    expect(details).toEqual([expect.stringContaining('needs one bed'), expect.stringContaining('needs one bed'), expect.stringContaining('needs 2 beds')])
    const need = deutsch('overview-beds-people-need', { people: 3, beds: 4 })
    const offer = deutsch('overview-beds-people-offer', { people: 1, beds: 3 })
    expect(`${need}, ${offer}. ${deutsch('overview-beds-missing', { count: 1 })}`).toBe('3 Personen brauchen 4 Betten, eine Person bietet 3. Ein Bett fehlt.')
    expect(deutsch('overview-filter-need')).toBe('Braucht Betten')
    expect(['braucht ein Bett', 'braucht 2 Betten']).toEqual([deutsch('overview-beds-need', { count: 1 }), deutsch('overview-beds-need', { count: 2 })])
  })

  it('sets, shows and focuses the filter of needed beds from the missing bed', async () => {
    organizerPage(weekend, overviewOf(beds))
    await userEvent.click(await screen.findByRole('button', { name: 'One bed is missing.' }))
    const chip = screen.getByRole('button', { name: 'Needs beds 3' })
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(chip)
    expect(chip.closest('[data-slot=collapsible-content]')!.hasAttribute('hidden')).toBe(false)
    expect(names()).toEqual(['Anna Bergmann', 'Friedrich Dornbusch', 'Tobias Fuchs'])
    await userEvent.click(screen.getByRole('button', { name: 'One bed is missing.' }))
    expect(chip.getAttribute('aria-pressed')).toBe('true')
  })

  it.each([
    [[], 'Nobody needs a bed.', 'Niemand braucht ein Bett.'],
    [[{ ...base, bedCount: 2 }, { ...base, invitationId: 2, beds: 'offer' as const, bedCount: 2 }], 'One person needs 2 beds, one person offers 2.', 'Eine Person braucht 2 Betten, eine Person bietet 2.'],
  ])('reads a sentence about beds without shortage', async (shown, english, germanText) => {
    organizerPage(weekend, overviewOf([{ ...base, ...silent, invitationId: 9, firstName: 'Paul', lastName: 'Roth' }, ...shown]))
    expect((await screen.findByText(new RegExp(english.replace('.', '\\.')))).textContent).toContain(english)
    expect(screen.queryByRole('button', { name: /missing/ })).toBeNull()
    const people = shown.filter((row) => row.beds === 'need').length
    const sentence = people === 0 ? deutsch('overview-beds-nobody') : `${deutsch('overview-beds-people-need', { people, beds: 2 })}, ${deutsch('overview-beds-people-offer', { people: 1, beds: 2 })}`
    expect(`${sentence}.`).toBe(germanText)
  })

  it('names beds to spare', async () => {
    organizerPage(weekend, overviewOf([base, { ...base, invitationId: 2, firstName: 'Ole', beds: 'offer', bedCount: 3 }]))
    expect((await screen.findByText(/One person needs one bed/)).textContent).toContain('one person offers 3. 2 beds to spare.')
  })

  it('plans rides and leaves out a response without a statement about a car', async () => {
    const rides: OverviewRow[] = [
      { ...base, invitationId: 1, firstName: 'Jonas', freeSeats: 3 },
      { ...base, invitationId: 2, firstName: 'Miriam', freeSeats: 0 },
      { ...base, invitationId: 3, firstName: 'Lea', car: 'none', freeSeats: null },
      { ...base, invitationId: 4, firstName: 'Paul', car: null, freeSeats: null },
    ]
    organizerPage(weekend, overviewOf(rides))
    expect(await screen.findByText('2 cars with 3 free seats.')).toBeTruthy()
    const cars = await Promise.all(['Jonas Becker', 'Miriam Becker', 'Lea Becker', 'Paul Becker'].map(async (name) => (await rowOf(name)).textContent))
    expect(cars[0]).toContain('car, 3 free seats')
    expect(cars[1]).toContain('car, no free seat')
    expect(cars[2]).toContain('no car')
    expect(cars[3]).not.toMatch(/car/)
    expect(screen.queryByText(/need a ride/)).toBeNull()
    expect(deutsch('overview-cars-sentence', { cars: 2, seats: 3 })).toBe('2 Autos mit 3 freien Plätzen.')
    expect([0, 3].map((seats) => carSummary(deutsch, { car: 'drive', freeSeats: seats }))).toEqual(['Auto, kein Platz frei', 'Auto, 3 Plätze frei'])
    expect(carSummary(deutsch, { car: 'none', freeSeats: null })).toBe('ohne Auto')
    expect(carSummary(deutsch, { car: null, freeSeats: null })).toBe('')
  })

  it('names the failed mails with the sign of a warning', async () => {
    organizerPage()
    const failed = await within(await screen.findByRole('region', { name: 'Responses' })).findByText('1 mail failed')
    expect(failed.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(deutsch('overview-mails-failed', { count: 1 })).toBe('1 Mail gescheitert')
  })

  it('recovers from a failed overview once the server answers again', async () => {
    silenceProvokedErrors('The API answered with status 500')
    let failing = true
    organizerPage()
    server.use(http.get('*/api/gatherings/5/overview', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(overview))))
    const [retry] = await screen.findAllByRole('button', { name: 'Try again' })
    failing = false
    await userEvent.click(retry!)
    expect(await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
    expect(await screen.findByText('Sophie Graf')).toBeTruthy()
  })
})

describe('search, filters and view', () => {
  it('finds members by first or last name, ignoring case', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search name' }), 'BEC')
    expect(names()).toEqual(['Anna Becker'])
    expect(count()).toBe('1 of 5 invitations: search “BEC”')
    await userEvent.clear(screen.getByRole('searchbox'))
    await userEvent.type(screen.getByRole('searchbox'), 'len')
    expect(names()).toEqual(['Lena Wolf'])
  })

  it('filters by status with the chips', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    await userEvent.click(screen.getByRole('radio', { name: 'Pending 1' }))
    expect(names()).toEqual(['Sophie Graf'])
    await userEvent.click(screen.getByRole('radio', { name: 'All 5' }))
    expect(names()).toHaveLength(5)
    const chosen = screen.getByRole('radio', { checked: true })
    expect(chosen.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('counts members who need a ride next to the free seats', async () => {
    const shown: OverviewRow[] = [
      { ...base, invitationId: 1, firstName: 'Jonas', freeSeats: 3 },
      { ...base, invitationId: 2, firstName: 'Miriam', car: 'ride', freeSeats: null },
      { ...base, invitationId: 3, firstName: 'Lea', car: 'ride', freeSeats: null },
    ]
    organizerPage(weekend, overviewOf(shown))
    expect(await screen.findByText('One car with 3 free seats.')).toBeTruthy()
    expect(screen.getByText('2 members need a ride.')).toBeTruthy()
    expect((await rowOf('Miriam Becker')).textContent).toContain('needs a ride')
    expect((await rowOf('Lea Becker')).textContent).toContain('needs a ride')
    expect(deutsch('overview-rides-sentence', { count: 2 })).toBe('2 Mitglieder suchen eine Mitfahrt.')
    expect(deutsch('overview-rides-sentence', { count: 1 })).toBe('Ein Mitglied sucht eine Mitfahrt.')
    expect(carSummary(deutsch, { car: 'ride', freeSeats: null })).toBe('sucht Mitfahrt')
  })

  it('filters members who need a ride and adds those with a car', async () => {
    const shown: OverviewRow[] = [
      { ...base, invitationId: 1, firstName: 'Jonas', car: 'ride', freeSeats: null },
      { ...base, invitationId: 2, firstName: 'Miriam', car: 'ride', freeSeats: null },
      { ...base, invitationId: 3, firstName: 'Lea', car: 'none', freeSeats: null },
      { ...base, invitationId: 4, firstName: 'Paul' },
    ]
    organizerPage(weekend, overviewOf(shown))
    await rowOf('Jonas Becker')
    await openFilters()
    expect(screen.getByRole('button', { name: 'Without car 1' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Needs a ride 2' }))
    expect(names()).toEqual(['Jonas Becker', 'Miriam Becker'])
    await userEvent.click(screen.getByRole('button', { name: 'With car 1' }))
    expect(names()).toEqual(['Jonas Becker', 'Miriam Becker', 'Paul Becker'])
    expect(deutsch('overview-filter-ride')).toBe('Sucht Mitfahrt')
  })

  it('adds rows within a group and narrows them across groups', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Needs beds 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Offers beds 1' }))
    expect(names()).toEqual(['Anna Becker', 'Ben Kraus', 'Lena Wolf'])
    await userEvent.click(screen.getByRole('button', { name: 'Without car 1' }))
    expect(names()).toEqual(['Lena Wolf'])
    expect(screen.getByText('More filters (3 active)')).toBeTruthy()
  })

  it('counts the shown rows and names the filters', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    await openFilters()
    expect(count()).toBe('5 invitations')
    await userEvent.click(screen.getByRole('radio', { name: 'Accepted 3' }))
    expect(count()).toBe('3 of 5 invitations: Accepted')
    await userEvent.click(screen.getByRole('button', { name: 'Needs beds 2' }))
    await userEvent.type(screen.getByRole('searchbox'), 'Ben')
    expect(count()).toBe('1 of 5 invitations: Accepted, Needs beds, search “Ben”')
    expect(deutsch('overview-count-filtered', { shown: 5, total: 14, filters: deutsch('overview-filter-accepted') })).toBe('5 von 14 Einladungen: Zusagen')
    expect(deutsch('overview-count', { total: 14 })).toBe('14 Einladungen')
  })

  it('names the active filters on the closed disclosure', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    const trigger = screen.getByRole('button', { name: 'More filters' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('data-variant')).toBe('outline')
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Needs beds 2' }))
    await userEvent.click(trigger)
    expect(screen.queryByRole('button', { name: 'Needs beds 2' })).toBeNull()
    expect(trigger.textContent).toBe('More filters (1 active)')
    expect(deutsch('overview-filter-active', { count: 1 })).toBe('(1 aktiv)')
  })

  it('groups by status under headings of level 2 and lists every row in one list without groups', async () => {
    organizerPage()
    expect(await screen.findByRole('heading', { level: 2, name: 'Accepted (3)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Pending (1)' })).toBeTruthy()
    expect(screen.getAllByRole('list').filter((list) => list.closest('main'))).toHaveLength(3)
    const groupBy = screen.getByRole('combobox', { name: 'Group by' })
    expect(groupBy.textContent).toBe('Status')
    const choices = await openSelect(groupBy)
    expect(choices.getAllByRole('option').map((option) => option.textContent)).toEqual(['Status', 'Nothing'])
    await userEvent.click(choices.getByRole('option', { name: 'Nothing' }))
    expect(screen.queryByRole('heading', { level: 2, name: /\(\d\)/ })).toBeNull()
    expect(screen.getAllByRole('list').filter((list) => list.closest('main'))).toHaveLength(1)
    expect(deutsch('overview-group-heading', { name: deutsch('status-accepted'), count: 5 })).toBe('Zugesagt (5)')
    expect(['overview-group-by', 'overview-group-status', 'overview-group-section', 'overview-group-none'].map((id) => deutsch(id))).toEqual([
      'Gruppieren nach',
      'Status',
      'Register',
      'Nichts',
    ])
  })

  it('sorts by name and by arrival, with members without an arrival last', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    await chooseOption(screen.getByRole('combobox', { name: 'Group by' }), 'Nothing')
    expect(names()).toEqual(['Anna Becker', 'Sophie Graf', 'Ben Kraus', 'Moritz Lange', 'Lena Wolf'])
    await chooseOption(screen.getByRole('combobox', { name: 'Sort by' }), 'Arrival')
    expect(names()).toEqual(['Lena Wolf', 'Anna Becker', 'Ben Kraus', 'Sophie Graf', 'Moritz Lange'])
  })

  it('names the cause of an empty list and resets search and filters', async () => {
    const { container } = organizerPage()
    await rowOf('Anna Becker')
    await userEvent.click(screen.getByRole('radio', { name: 'Pending 1' }))
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.getByText('Nobody matches the search “xyz” and the filters.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('')
    expect(screen.getByRole('radio', { name: 'All 5' }).getAttribute('aria-checked')).toBe('true')
    expect(names()).toHaveLength(5)
    expect(document.activeElement?.textContent).toBe('5 invitations')
    expect(deutsch('overview-empty-search', { term: 'xyz' })).toBe('Niemand passt auf die Suche „xyz“.')
    expect(deutsch('reset-search-and-filters')).toBe('Suche und Filter zurücksetzen')
  })
})

describe('rows of the overview', () => {
  it('shows status, presence bar and details, and marks a period outside the days', async () => {
    organizerPage()
    const anna = await rowOf('Anna Becker')
    expect(within(anna).getByText('Accepted')).toBeTruthy()
    expect(within(anna).getByRole('img', { name: 'whole gathering' })).toBeTruthy()
    expect(within(anna).getByText('needs one bed, car, 3 free seats')).toBeTruthy()
    const ben = await rowOf('Ben Kraus')
    expect(within(ben).getByRole('img', { name: 'Fri 18:00 to Sun 15:00' })).toBeTruthy()
    expect(within(ben).getByText('Fri 18:00 to Sun 15:00, needs one bed, car, no free seat')).toBeTruthy()
    const lena = await rowOf('Lena Wolf')
    expect(within(lena).getByText('outside the days')).toBeTruthy()
    expect(within(lena).getByText('“Brings scores for the altos”')).toBeTruthy()
    const moritz = await rowOf('Moritz Lange')
    expect(within(moritz).queryByRole('img')).toBeNull()
    expect(within(moritz).getByText('“Holiday”')).toBeTruthy()
    expect(deutsch('overview-comment', { comment: 'Leider im Urlaub.' })).toBe('„Leider im Urlaub.“')
  })

  it('puts name and status first in a row and the labels of the days above each group with bars', async () => {
    const { container } = organizerPage()
    const anna = await rowOf('Anna Becker')
    expect([...anna.children].slice(0, 2).map((child) => child.textContent)).toEqual(['Anna Becker', 'Accepted'])
    const labels = container.querySelectorAll('li[aria-hidden="true"] [data-slot="day-labels"]')
    expect(labels).toHaveLength(1)
    expect(labels[0]!.closest('ul')).toBe(anna.closest('ul'))
  })

  it('names the period of a long gathering with its dates', async () => {
    const summer: Gathering = { ...weekend, start: { date: '2027-07-05' }, end: { date: '2027-07-18' } }
    const stay: OverviewRow = { ...base, arrival: '2027-07-11T10:00', departure: '2027-07-16T18:00' }
    organizerPage(summer, overviewOf([stay]))
    expect(await screen.findByRole('img', { name: 'Sun, July 11, 10:00 to Fri, July 16, 18:00' })).toBeTruthy()
  })

  it('shows a failed mail as a warning with a resend named after the member', async () => {
    let resent = false
    server.use(
      http.post('*/api/invitations/5/resend', () => {
        resent = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { container } = organizerPage()
    const sophie = await rowOf('Sophie Graf')
    const warning = within(sophie).getByText('mail failed')
    expect(warning.querySelector('[data-slot="sign"]')!.getAttribute('class')).toContain('text-warning')
    expect(warning.closest('[data-slot="alert"]')).toBeNull()
    const button = within(sophie).getByRole('button', { name: 'Send invitation to Sophie Graf' })
    expect(labelOf(button)).toBe('Send invitation')
    expect(await violations(container)).toEqual([])
    server.use(getOverviewMockHandler(overviewOf(rows.map((row) => (row.mail === 'failed' ? { ...row, mail: 'waiting' } : row)))))
    await confirmQuestion(...invitationTo('Sophie Graf'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(resent).toBe(true)
    expect(within(sophie).queryByRole('button')).toBeNull()
    expect(deutsch('invitation-send-name', { name: 'Emil Petersen' })).toBe('Einladung senden an Emil Petersen')
    expect(deutsch('cancellation-send-name', { name: 'Emil Petersen' })).toBe('Absage senden an Emil Petersen')
    expect([deutsch('invitation-mail-failed'), deutsch('invitation-link-revoked'), deutsch('invitation-send'), deutsch('cancellation-send')]).toEqual([
      'Mail gescheitert',
      'Link widerrufen',
      'Einladung senden',
      'Absage senden',
    ])
  })

  it('asks before it sends the invitation and names the end of a working link', async () => {
    const sent = recordInvitationRequests(204)
    organizerPage()
    const question = await openQuestion('Send invitation to Sophie Graf')
    expect(
      screen.getByRole('alertdialog', {
        name: 'Send invitation to Sophie Graf?',
        description: 'Sophie Graf gets a mail with the invitation to Rehearsal weekend. The mail holds a new link. The old link stops working then.',
      }),
    ).toBe(question)
    expect(await violations(question)).toEqual([])
    await closeQuestion()
    expect(sent).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation to Sophie Graf' })))
    expect(deutsch('invitation-send-title', { name: 'Sophie Graf' })).toBe('Einladung an Sophie Graf senden?')
    expect(deutsch('invitation-send-text', { name: 'Sophie Graf', title: 'Probe' })).toBe('Sophie Graf bekommt eine Mail mit der Einladung zum Treffen Probe.')
    expect(deutsch('mail-replaces-link')).toBe('Die Mail enthält einen neuen Link. Der alte Link funktioniert dann nicht mehr.')
  })

  it('keeps the question and its failure when the member answers meanwhile and the row changes its group', async () => {
    recordInvitationRequests(500)
    const { queryClient } = organizerPage()
    await rowOf('Sophie Graf')
    await expectFailureInQuestion(...invitationTo('Sophie Graf'))
    server.use(getOverviewMockHandler(overviewOf(rows.map((row) => (row.invitationId === 5 ? { ...row, status: 'declined' } : row)))))
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Pending/, hidden: true })).toBeNull())
    expect(within(screen.getByRole('alertdialog')).getByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await closeQuestion()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation to Sophie Graf' })))
  })

  it('names a refusal of the server in the question and not in the row', async () => {
    server.use(http.post('*/api/invitations/5/resend', () => refusal('gathering', 'ended')))
    organizerPage()
    const sophie = await rowOf('Sophie Graf')
    const question = await confirmQuestion(...invitationTo('Sophie Graf'))
    expect((await within(question).findByText('This gathering has ended and can no longer change.')).closest('[role="alert"]')).toBeTruthy()
    expect(within(sophie).queryByText('This gathering has ended and can no longer change.')).toBeNull()
    await closeQuestion()
    expect(within(sophie).getByRole('button', { name: 'Send invitation to Sophie Graf' })).toBeTruthy()
  })

  it('shows a revoked link with the resend action', async () => {
    const revoked = { ...base, invitationId: 6, firstName: 'Paul', lastName: 'Roth', linkActive: false }
    organizerPage(weekend, overviewOf([...rows, revoked]))
    const paul = await rowOf('Paul Roth')
    expect(within(paul).getByText('link revoked')).toBeTruthy()
    await openQuestion('Send invitation to Paul Roth')
    expect(screen.getByRole('alertdialog', { description: 'Paul Roth gets a mail with the invitation to Rehearsal weekend.' })).toBeTruthy()
  })

  it('shows neither the revoked link nor the action after an accepted resend whose overview does not load', async () => {
    recordInvitationRequests(204)
    const revoked = { ...base, invitationId: 6, firstName: 'Paul', lastName: 'Roth', linkActive: false }
    const { queryClient } = organizerPage(weekend, overviewOf([revoked]))
    const paul = await rowOf('Paul Roth')
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.error()))
    await confirmQuestion(...invitationTo('Paul Roth'))
    await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(within(paul).queryByText('link revoked')).toBeNull()
    expect(within(paul).queryByRole('button')).toBeNull()
  })

  it.each([
    ['a pending member', weekend, {}, 'Remind one member'],
    ['an inactive member outside of a project', weekend, { active: false }, 'Remind one member'],
    ['an inactive member in a project', { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Oratorio' }] }, { active: false }, undefined],
    ['a member with an answer', weekend, { status: 'accepted' as const }, undefined],
  ])('counts for the reminder only who gets it after a resend renewed the revoked link of %s and the overview does not load', async (_, gathering, change, button) => {
    recordInvitationRequests(204)
    const revoked: OverviewRow = { ...base, invitationId: 6, firstName: 'Paul', lastName: 'Roth', status: 'pending', linkActive: false, remindable: false, ...change }
    const { queryClient } = organizerPage(gathering, overviewOf([revoked]))
    const paul = await rowOf('Paul Roth')
    expect(screen.queryByRole('button', { name: /^Remind/ })).toBeNull()
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.error()))
    await confirmQuestion(...invitationTo('Paul Roth'))
    await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
    await waitFor(() => expect(within(paul).queryByText('link revoked')).toBeNull())
    expect(screen.queryAllByRole('button', { name: /^Remind/ }).map(labelOf)).toEqual(button ? [button] : [])
  })

  it('keeps a failed mail when the gathering ended before the cancellation and the overview does not load', async () => {
    const { queryClient } = organizerPage()
    await rowOf('Sophie Graf')
    server.use(
      http.post('*/api/gatherings/5/cancellation', () => HttpResponse.json({ errors: [{ field: 'gathering', code: 'ended' }] }, { status: 422 })),
      getGetGatheringMockHandler({ ...weekend, begun: true, ended: true }),
      http.get('*/api/gatherings/5/overview', () => HttpResponse.error()),
    )
    await confirmQuestion('Cancel gathering')
    await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
    expect(within(await rowOf('Sophie Graf')).getByText('mail failed')).toBeTruthy()
  })

  it.each([
    ['ended', { ...weekend, begun: true, ended: true }],
    ['cancelled and ended', { ...weekend, cancelled: true, begun: true, ended: true }],
  ])('shows the warning without the resend action on a %s gathering', async (_, gathering) => {
    organizerPage(gathering)
    const sophie = await rowOf('Sophie Graf')
    expect(within(sophie).getByText('mail failed')).toBeTruthy()
    expect(within(sophie).queryByRole('button')).toBeNull()
  })

  describe('of a cancelled gathering', () => {
    const cancelled: Gathering = { ...weekend, cancelled: true }

    it.each([
      ['an active', true],
      ['a revoked', false],
    ])('sends only the cancellation again and offers it anew once that mail fails too for %s link', async (_, linkActive) => {
      const sent = recordInvitationRequests(204)
      const failed: OverviewRow = { ...base, ...silent, invitationId: 5, firstName: 'Sophie', lastName: 'Graf', status: 'pending', linkActive, mail: 'failed' }
      const { queryClient } = organizerPage(cancelled, overviewOf([failed]))
      const sophie = await rowOf('Sophie Graf')
      server.use(getOverviewMockHandler(overviewOf([{ ...failed, mail: 'waiting' }])))
      await confirmQuestion(...cancellationTo('Sophie Graf'))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(within(sophie).queryByText('mail failed')).toBeNull()
      expect(within(sophie).queryByRole('button')).toBeNull()
      expect(sent).toEqual(['/api/invitations/5/cancellation-mail'])
      server.use(getOverviewMockHandler(overviewOf([failed])))
      await act(() => queryClient.invalidateQueries())
      expect(await within(sophie).findByRole('button', { name: 'Send cancellation to Sophie Graf' })).toBeTruthy()
    })

    it('offers the action again only once the overview has loaded after an accepted resend', async () => {
      recordInvitationRequests(204)
      const { queryClient } = organizerPage(cancelled)
      const sophie = await rowOf('Sophie Graf')
      server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.error()))
      await confirmQuestion(...cancellationTo('Sophie Graf'))
      await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(within(sophie).queryByText('mail failed')).toBeNull()
      expect(within(sophie).queryByRole('button')).toBeNull()
      await userEvent.type(screen.getByRole('searchbox'), 'Anna')
      expect(names()).toEqual(['Anna Becker'])
      await userEvent.clear(screen.getByRole('searchbox'))
      const shownAgain = await rowOf('Sophie Graf')
      expect(within(shownAgain).queryByRole('button')).toBeNull()
      server.use(getOverviewMockHandler(overview))
      await act(() => queryClient.invalidateQueries())
      expect(await within(shownAgain).findByRole('button', { name: 'Send cancellation to Sophie Graf' })).toBeTruthy()
    })

    it.each([
      ['the cancellation is accepted', () => new HttpResponse(null, { status: 204 })],
      ['the gathering is cancelled meanwhile', () => HttpResponse.json({ errors: [{ field: 'gathering', code: 'cancelled' }] }, { status: 422 })],
    ])('offers no resend for an invitation mail that failed before when %s and the overview does not load', async (_, answer) => {
      const { queryClient } = organizerPage()
      const sophie = await rowOf('Sophie Graf')
      expect(within(sophie).getByRole('button', { name: 'Send invitation to Sophie Graf' })).toBeTruthy()
      server.use(
        http.post('*/api/gatherings/5/cancellation', answer),
        getGetGatheringMockHandler(cancelled),
        http.get('*/api/gatherings/5/overview', () => HttpResponse.error()),
      )
      await confirmQuestion('Cancel gathering')
      await screen.findByText('Cancelled')
      await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
      expect(within(await rowOf('Sophie Graf')).queryByRole('button')).toBeNull()
    })

    it('offers no resend when a load of the overview from before the cancellation answers after it', async () => {
      const { queryClient } = organizerPage()
      await rowOf('Sophie Graf')
      const overviewLoads: ((response: Response) => void)[] = []
      const gatheringLoads: ((response: Response) => void)[] = []
      server.use(
        http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 204 })),
        http.get('*/api/gatherings/5', () => new Promise<Response>((resolve) => gatheringLoads.push(resolve))),
        http.get('*/api/gatherings/5/overview', () =>
          overviewLoads.length > 0 ? HttpResponse.error() : new Promise<Response>((resolve) => overviewLoads.push(resolve)),
        ),
      )
      act(() => void queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(5) }))
      await waitFor(() => expect(overviewLoads).toHaveLength(1))
      await confirmQuestion('Cancel gathering')
      await waitFor(() => expect(gatheringLoads).toHaveLength(1))
      overviewLoads[0]!(HttpResponse.json(overview))
      await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.fetchStatus).toBe('idle'))
      gatheringLoads[0]!(HttpResponse.json(cancelled))
      await screen.findByText('Cancelled')
      await waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.status).toBe('error'))
      expect(within(await rowOf('Sophie Graf')).queryByRole('button')).toBeNull()
    })

    it('asks before it sends the cancellation and says nothing about the link', async () => {
      const sent = recordInvitationRequests(204)
      organizerPage(cancelled)
      await openQuestion('Send cancellation to Sophie Graf')
      expect(
        screen.getByRole('alertdialog', { name: 'Send cancellation to Sophie Graf?', description: 'Sophie Graf gets a mail with the cancellation of Rehearsal weekend.' }),
      ).toBeTruthy()
      await closeQuestion()
      expect(sent).toEqual([])
      expect(deutsch('cancellation-send-title', { name: 'Sophie Graf' })).toBe('Absage an Sophie Graf senden?')
      expect(deutsch('cancellation-send-text', { name: 'Sophie Graf', title: 'Probe' })).toBe('Sophie Graf bekommt eine Mail mit der Absage des Treffens Probe.')
    })

    it('keeps the failure in the question once the row offers no action and then focuses the main heading', async () => {
      recordInvitationRequests(500)
      const failed: OverviewRow = { ...base, invitationId: 5, firstName: 'Sophie', lastName: 'Graf', linkActive: false, mail: 'failed' }
      const { queryClient } = organizerPage(cancelled, overviewOf([failed]))
      const sophie = await rowOf('Sophie Graf')
      await expectFailureInQuestion(...cancellationTo('Sophie Graf'))
      server.use(getOverviewMockHandler(overviewOf([{ ...failed, mail: 'waiting' }])))
      await act(() => queryClient.invalidateQueries())
      expect(await within(sophie).findByText('link revoked')).toBeTruthy()
      expect(within(screen.getByRole('alertdialog')).getByText('The server did not answer. Try again in a moment.')).toBeTruthy()
      await closeQuestion()
      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })))
    })

    it('names a refusal of the server in the question and keeps the action', async () => {
      server.use(http.post('*/api/invitations/5/cancellation-mail', () => refusal('gathering', 'notCancelled')))
      organizerPage(cancelled)
      const question = await confirmQuestion(...cancellationTo('Sophie Graf'))
      expect(await within(question).findByText('This gathering is not cancelled, so no cancellation goes out.')).toBeTruthy()
      await closeQuestion()
      expect(screen.getByRole('button', { name: 'Send cancellation to Sophie Graf' })).toBeTruthy()
    })

    it('shows a revoked link without the action', async () => {
      const revoked = { ...base, invitationId: 6, firstName: 'Paul', lastName: 'Roth', linkActive: false }
      organizerPage(cancelled, overviewOf([revoked]))
      const paul = await rowOf('Paul Roth')
      expect(within(paul).getByText('link revoked')).toBeTruthy()
      expect(within(paul).queryByRole('button')).toBeNull()
    })
  })

  it('shows no initials', async () => {
    organizerPage()
    const anna = await rowOf('Anna Becker')
    expect(within(anna).queryByText('AB')).toBeNull()
  })
})

function chips(): string[] {
  const group = screen.getByRole('toolbar', { name: 'Sections', hidden: true })
  return within(group)
    .getAllByRole('button')
    .map((chip) => chip.textContent)
}

function headings(): string[] {
  return screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent)
    .filter((text) => /\(\d+\)$/.test(text))
}

const sections = [
  { id: 1, name: 'Alto' },
  { id: 2, name: 'Bass' },
  { id: 3, name: 'Tenor' },
]
const sectioned: OverviewRow[] = [
  { ...rows[0]!, sectionId: 1 },
  { ...rows[1]!, sectionId: 2 },
  { ...rows[2]!, sectionId: 1 },
  { ...rows[3]!, sectionId: 2 },
  { ...rows[4]!, sectionId: 1 },
  { ...base, ...silent, invitationId: 6, firstName: 'Paul', lastName: 'Ernst', status: 'pending', changedBy: null, changedAt: null, remindable: true, sectionId: null },
]
const sectionedOverview = { ...overviewOf(sectioned), sections }

async function addFirstSection(queryClient: QueryClient) {
  server.use(getOverviewMockHandler(sectionedOverview))
  await queryClient.invalidateQueries()
  await screen.findByRole('region', { name: 'Staffing' })
}

describe('sections of the overview', () => {
  it('offers a counted chip per section in their order and the chip without a section last', async () => {
    const { container } = organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0', 'No section 1'])
    expect(deutsch('overview-filter-sections')).toBe('Register')
    expect(deutsch('overview-filter-no-section')).toBe('Ohne Register')
    expect(await violations(container)).toEqual([])
  })

  it('shows no chip without a section while every invited member has one', async () => {
    organizerPage(weekend, { ...overviewOf(sectioned.slice(0, 5)), sections })
    await rowOf('Anna Becker')
    await openFilters()
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0'])
  })

  it('narrows a section by status and adds a second section', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Alto 3' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Pending 2' }))
    expect(names()).toEqual(['Sophie Graf'])
    await userEvent.click(screen.getByRole('radio', { name: 'All 6' }))
    await userEvent.click(screen.getByRole('button', { name: 'Bass 2' }))
    expect(names()).toHaveLength(5)
    expect(names()).not.toContain('Paul Ernst')
  })

  it('names the chosen sections in the count and on the disclosure, and clears them on reset', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Alto 3' }))
    expect(count()).toBe('3 of 6 invitations: Alto')
    await userEvent.click(screen.getByRole('button', { name: 'Needs beds 2' }))
    expect(screen.getByRole('button', { name: /^More filters/ }).textContent).toBe('More filters (2 active)')
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByRole('button', { name: 'Alto 3' }).getAttribute('aria-pressed')).toBe('false')
    expect(count()).toBe('6 invitations')
    expect(deutsch('overview-count-filtered', { shown: 3, total: 14, filters: 'Alto' })).toBe('3 von 14 Einladungen: Alto')
    expect(deutsch('overview-filter-active', { count: 2 })).toBe('(2 aktiv)')
  })

  it('shows the section between name and status, and nothing for a member without one', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await chooseOption(screen.getByRole('combobox', { name: 'Group by' }), 'Status')
    const anna = await rowOf('Anna Becker')
    expect([...anna.children].map((child) => child.textContent)).toContain('Alto')
    const alto = [...anna.children].find((child) => child.textContent === 'Alto')!
    expect(alto.className).toContain('@columns/list:-order-1')
    const paul = await rowOf('Paul Ernst')
    expect(within(paul).queryByText(/Alto|Bass|Tenor/)).toBeNull()
  })

  it('opens grouped by section while a section exists', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    expect(screen.getByRole('combobox', { name: 'Group by' }).textContent).toBe('Section')
    expect(headings()).toEqual(['Alto (3)', 'Bass (2)', 'No section (1)'])
  })

  it('keeps a chosen grouping when the overview loads again and forgets it with the page', async () => {
    const { queryClient } = organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    const choices = await openSelect(screen.getByRole('combobox', { name: 'Group by' }))
    expect(choices.getAllByRole('option').map((option) => option.textContent)).toEqual(['Status', 'Section', 'Nothing'])
    await userEvent.click(choices.getByRole('option', { name: 'Status' }))
    expect(headings()).toEqual(['Accepted (3)', 'Declined (1)', 'Pending (2)'])
    server.use(getOverviewMockHandler({ ...overviewOf(sectioned.slice(0, 5)), sections }))
    await queryClient.invalidateQueries()
    await waitFor(() => expect(headings()).toEqual(['Accepted (3)', 'Declined (1)', 'Pending (1)']))
    expect(screen.getByRole('combobox', { name: 'Group by' }).textContent).toBe('Status')
    cleanup()
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    expect(screen.getByRole('combobox', { name: 'Group by' }).textContent).toBe('Section')
  })

  it('groups by section in their order, without a section in the rows and without an empty section', async () => {
    const { container } = organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    expect(headings()).toEqual(['Alto (3)', 'Bass (2)', 'No section (1)'])
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0', 'No section 1'])
    const anna = await rowOf('Anna Becker')
    expect(within(anna).queryByText('Alto')).toBeNull()
    expect(container.querySelector('[class*="-order-1"]')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('counts the shown rows of a section while filtered', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await userEvent.click(screen.getByRole('radio', { name: 'Accepted 3' }))
    expect(headings()).toEqual(['Alto (2)', 'Bass (1)'])
  })

  it.each([
    ['the mouse', () => userEvent.click(screen.getByRole('option', { name: 'Status' }))],
    ['Enter', () => userEvent.keyboard('{Enter}')],
  ])('keeps the status that was picked with %s while already shown when the first section appears', async (_, pick) => {
    const { queryClient } = organizerPage()
    await rowOf('Anna Becker')
    const groupBy = screen.getByRole('combobox', { name: 'Group by' })
    await openSelect(groupBy)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Status' })))
    await pick()
    expect(screen.queryByRole('listbox')).toBeNull()
    await addFirstSection(queryClient)
    expect(groupBy.textContent).toBe('Status')
    expect(headings()).toEqual(['Accepted (3)', 'Declined (1)', 'Pending (2)'])
    expect((await openSelect(groupBy)).getByRole('option', { name: 'Section' })).toBeTruthy()
  })

  it('groups by section when the first section appears and nobody touched the select', async () => {
    const { queryClient } = organizerPage()
    await rowOf('Anna Becker')
    const groupBy = screen.getByRole('combobox', { name: 'Group by' })
    expect(groupBy.textContent).toBe('Status')
    await addFirstSection(queryClient)
    expect(groupBy.textContent).toBe('Section')
    expect(headings()).toEqual(['Alto (3)', 'Bass (2)', 'No section (1)'])
  })

  it.each([
    ['Escape', '{Escape}'],
    ['an arrow key and Escape', '{ArrowDown}{Escape}'],
  ])('groups by section when the first section appears after the list was left with %s', async (_, keys) => {
    const { queryClient } = organizerPage()
    await rowOf('Anna Becker')
    const groupBy = screen.getByRole('combobox', { name: 'Group by' })
    await openSelect(groupBy)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Status' })))
    await userEvent.keyboard(keys)
    expect(screen.queryByRole('listbox')).toBeNull()
    await addFirstSection(queryClient)
    expect(groupBy.textContent).toBe('Section')
    expect(headings()).toEqual(['Alto (3)', 'Bass (2)', 'No section (1)'])
  })

  it('keeps the status chosen after nothing in a native select when the first section appears', async () => {
    emulateCoarsePointer()
    const { queryClient } = organizerPage()
    await rowOf('Anna Becker')
    const groupBy = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Group by' })
    await userEvent.selectOptions(groupBy, 'Nothing')
    await userEvent.selectOptions(groupBy, 'Status')
    await addFirstSection(queryClient)
    expect(groupBy.value).toBe('status')
    expect(headings()).toEqual(['Accepted (3)', 'Declined (1)', 'Pending (2)'])
  })

  it('falls back to status when the last section disappears', async () => {
    const { queryClient } = organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    const groupBy = screen.getByRole('combobox', { name: 'Group by' })
    expect(groupBy.textContent).toBe('Section')
    await openFilters()
    expect(screen.getByText('Sections')).toBeTruthy()
    server.use(getOverviewMockHandler(overview))
    await queryClient.invalidateQueries()
    await waitFor(() => expect(screen.queryByText('Sections')).toBeNull())
    expect(groupBy.textContent).toBe('Status')
    expect(headings()).toEqual(['Accepted (3)', 'Declined (1)', 'Pending (1)'])
  })

  it('shows no group and no section in rows while no section exists', async () => {
    const { container } = organizerPage()
    await rowOf('Anna Becker')
    await openFilters()
    expect(screen.queryByText('Sections')).toBeNull()
    expect(container.querySelector('[class*="-order-1"]')).toBeNull()
  })
})

/** Opens the disclosure of the filters of sections, beds and cars, which a narrow container keeps closed. */
async function openFilters() {
  await userEvent.click(screen.getByRole('button', { name: /^More filters/ }))
}

function staffing(): HTMLElement {
  return screen.getByRole('region', { name: 'Staffing' })
}

function staffingRows(): string[][] {
  return within(staffing())
    .getAllByRole('listitem')
    .map((item) => [...item.children].slice(0, 2).map((child) => child.textContent))
}

describe('staffing of the overview', () => {
  const allSectioned: OverviewRow[] = [...sectioned.slice(0, 5), { ...sectioned[5]!, sectionId: 1 }]
  const many = Array.from({ length: 13 }, (_, index) => ({ id: index + 1, name: `Section ${index + 1}` }))

  beforeEach(() => localStorage.clear())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.documentElement.style.fontSize = ''
  })

  it('stands between summary and search with a row per section in order and the row without a section last', async () => {
    const { container } = organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    const block = staffing()
    expect(summary().compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(block.compareDocumentPosition(screen.getByRole('searchbox')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(staffingRows()).toEqual([
      ['Alto', '2 of 3 accepted, 1 pending'],
      ['Bass', '1 of 2 accepted, 1 declined'],
      ['Tenor', 'nobody invited'],
      ['No section', '0 of 1 accepted, 1 pending'],
    ])
    expect(within(block).getByText('Accepted').closest('[aria-hidden="true"]')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('staffing-title')).toBe('Besetzung')
    expect(['accepted', 'tentative', 'declined', 'pending'].map((status) => deutsch(`staffing-key-${status}`))).toEqual(['Zugesagt', 'Vorläufig', 'Abgesagt', 'Offen'])
    expect(deutsch('staffing-nobody')).toBe('niemand eingeladen')
  })

  it('shows boxes in groups of five in the order of the statuses and none for a section without members', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    const [alto, , tenor] = within(staffing()).getAllByRole('listitem')
    const boxes = [...alto!.querySelectorAll('[data-slot=staffing-box]')]
    expect(boxes.map((box) => box.getAttribute('data-status'))).toEqual(['accepted', 'accepted', 'pending'])
    expect(boxes[0]!.closest('[aria-hidden="true"]')).toBeTruthy()
    expect(tenor!.querySelector('[data-slot=staffing-box]')).toBeNull()
  })

  it('groups twelve boxes in five, five and two', async () => {
    const statuses = ['accepted', 'accepted', 'accepted', 'tentative', 'tentative', 'declined', 'declined', 'pending', 'pending', 'pending', 'pending', 'pending'] as const
    const twelve: OverviewRow[] = Array.from(statuses, (status, index) => ({ ...base, ...silent, invitationId: index + 1, firstName: `M${index}`, status, sectionId: 1 }))
    organizerPage(weekend, { ...overviewOf(twelve), sections })
    await rowOf('M0 Becker')
    const alto = within(staffing()).getAllByRole('listitem')[0]!
    expect(alto.children[1]!.textContent).toBe('3 of 12 accepted, 2 tentative, 2 declined, 5 pending')
    const groups = [...alto.children[2]!.children].map((group) => group.children.length)
    expect(groups).toEqual([5, 5, 2])
    expect(deutsch('staffing-accepted', { accepted: 3, total: 12 })).toBe('3 von 12 zugesagt')
    expect(deutsch('staffing-tentative', { count: 2 })).toBe('2 vorläufig')
    expect(deutsch('staffing-declined', { count: 2 })).toBe('2 abgesagt')
    expect(deutsch('staffing-pending', { count: 5 })).toBe('5 offen')
  })

  it('shows no row without a section while every invited member has one', async () => {
    organizerPage(weekend, { ...overviewOf(sectioned.slice(0, 5)), sections })
    await rowOf('Anna Becker')
    expect(staffingRows().map(([name]) => name)).toEqual(['Alto', 'Bass', 'Tenor'])
  })

  it('shows no block while no section exists', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    expect(screen.queryByRole('region', { name: 'Staffing' })).toBeNull()
  })

  it('counts like the chips of the sections', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0', 'No section 1'])
    expect(staffingRows().map(([, sentence]) => sentence)).toEqual(['2 of 3 accepted, 1 pending', '1 of 2 accepted, 1 declined', 'nobody invited', '0 of 1 accepted, 1 pending'])
  })

  it('switches the filter of a section with its name and moves the focus to the count', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    const alto = within(staffing()).getByRole('button', { name: 'Alto, filter list' })
    await userEvent.click(alto)
    expect(screen.getByRole('button', { name: 'Alto 3' }).getAttribute('aria-pressed')).toBe('true')
    expect(alto.getAttribute('aria-pressed')).toBe('true')
    expect(alto.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(count()).toBe('3 of 6 invitations: Alto')
    expect(document.activeElement?.textContent).toBe('3 of 6 invitations: Alto')
    await userEvent.click(alto)
    expect(screen.getByRole('button', { name: 'Alto 3' }).getAttribute('aria-pressed')).toBe('false')
    expect(alto.getAttribute('aria-pressed')).toBe('false')
    expect(alto.querySelector('svg')).toBeNull()
    expect(deutsch('staffing-filter', { section: 'Alt' })).toBe('Alt, Liste filtern')
  })

  it('acts on the chip without a section from its row', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(within(staffing()).getByRole('button', { name: 'No section, filter list' }))
    expect(screen.getByRole('button', { name: 'No section 1' }).getAttribute('aria-pressed')).toBe('true')
    expect(names()).toEqual(['Paul Ernst'])
  })

  it('shows the pending members of one section and keeps the search and other groups', async () => {
    organizerPage(weekend, sectionedOverview)
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Bass 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Needs beds 2' }))
    await userEvent.type(screen.getByRole('searchbox'), 'a')
    await userEvent.click(within(staffing()).getByRole('button', { name: '1 pending, Alto, filter list' }))
    expect(screen.getByRole('button', { name: 'Alto 3' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Bass 2' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Needs beds 2' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Pending 2' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('a')
    expect(document.activeElement?.getAttribute('role')).toBe('status')
    expect(within(staffing()).queryByRole('button', { name: /pending, Bass/ })).toBeNull()
    expect(deutsch('staffing-filter-pending', { count: 5, section: 'Alt' })).toBe('5 offen, Alt, Liste filtern')
  })

  it('folds with more than 6 sections in a narrow container and names their number', async () => {
    organizerPage(weekend, { ...overviewOf(allSectioned), sections: many })
    await rowOf('Anna Becker')
    const trigger = within(staffing()).getByRole('button', { name: /^Staffing/ })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('data-variant')).toBe('outline')
    expect(trigger.textContent).toBe('Staffing13 sections')
    expect(within(staffing()).queryAllByRole('listitem')).toHaveLength(0)
    expect(localStorage.getItem('adunata.staffing-open')).toBeNull()
    expect(deutsch('staffing-sections', { count: 13 })).toBe('13 Register')
  })

  it('opens unfolded with up to 6 sections in a narrow container and stores nothing', async () => {
    organizerPage(weekend, { ...sectionedOverview, sections: [...sections, { id: 4, name: 'Soprano' }] })
    await rowOf('Anna Becker')
    const trigger = within(staffing()).getByRole('button', { name: 'Staffing' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.textContent).toBe('Staffing')
    expect(localStorage.getItem('adunata.staffing-open')).toBeNull()
  })

  it('remembers a fold choice for every gathering over the rule of 6 sections', async () => {
    const overviewOfMany = { ...overviewOf(allSectioned), sections: many }
    const { unmount } = organizerPage(weekend, overviewOfMany)
    await rowOf('Anna Becker')
    await userEvent.click(within(staffing()).getByRole('button', { name: /^Staffing/ }))
    expect(within(staffing()).getByRole('button', { name: 'Staffing' }).getAttribute('aria-expanded')).toBe('true')
    expect(localStorage.getItem('adunata.staffing-open')).toBe('true')
    unmount()
    organizerPage({ ...weekend, id: 6 }, overviewOfMany)
    await rowOf('Anna Becker')
    expect(within(staffing()).getByRole('button', { name: 'Staffing' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('follows a block unfolded in another tab', async () => {
    organizerPage(weekend, { ...overviewOf(allSectioned), sections: many })
    await rowOf('Anna Becker')
    const trigger = within(staffing()).getByRole('button', { name: /^Staffing/ })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    localStorage.setItem('adunata.staffing-open', 'true')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'adunata.staffing-open' })))
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('opens the block of another gathering unfolded while the browser refuses to store the choice', async () => {
    refuseBrowserStorage()
    const { router } = organizerPage(weekend, { ...overviewOf(allSectioned), sections: many })
    await rowOf('Anna Becker')
    await userEvent.click(within(staffing()).getByRole('button', { name: /^Staffing/ }))
    expect(localStorage.getItem('adunata.staffing-open')).toBeNull()
    organizerHandlers({ ...weekend, id: 6, title: 'Summer concert' }, { ...overviewOf(allSectioned), sections: many })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '6' } }))
    await screen.findByRole('heading', { level: 1, name: /Summer concert/ })
    await rowOf('Anna Becker')
    expect(within(staffing()).getByRole('button', { name: 'Staffing' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('stands open without a control that folds it in a wide container', async () => {
    wideContainers()
    organizerPage(weekend, { ...overviewOf(allSectioned), sections: many })
    await rowOf('Anna Becker')
    expect(within(staffing()).queryByRole('button', { name: /^Staffing/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
    expect(staffing().querySelector('[data-slot=collapsible]')!.getAttribute('data-state')).toBe('open')
    const legend = within(staffing()).getByText('Accepted').closest('[aria-hidden="true"]')!
    const heading = within(staffing()).getByRole('heading', { name: 'Staffing' })
    expect([...staffing().querySelectorAll('h2, p, ul')].slice(0, 3)).toEqual([heading, legend, within(staffing()).getByRole('list')])
    expect(within(staffing()).getAllByRole('listitem')).toHaveLength(13)
  })
})

function remindCalls(status = 201) {
  const calls: string[] = []
  server.use(
    http.post('*/api/gatherings/5/reminders', ({ request }) => {
      calls.push(request.url)
      return status === 201 ? HttpResponse.json({ count: 2 }, { status }) : HttpResponse.json({ errors: [] }, { status })
    }),
  )
  return calls
}

function heldSend(endpoint: string) {
  const answers: ((response: Response) => void)[] = []
  server.use(http.post(`*/api/gatherings/5/${endpoint}`, () => new Promise<Response>((resolve) => answers.push(resolve))))
  return answers
}

async function clickOutsideDialog() {
  const overlay = document.querySelector('[data-slot="dialog-overlay"]')!
  await act(async () => {
    fireEvent.pointerDown(overlay)
    fireEvent.click(overlay)
  })
}

describe('recipients of the mails', () => {
  const contrary: OverviewRow[] = [
    { ...base, invitationId: 7, firstName: 'Clara', lastName: 'Schmidt', linkActive: false, active: false, remindable: true },
    { ...base, invitationId: 8, firstName: 'Jonas', lastName: 'Weber', notifiable: true, remindable: true },
    { ...base, invitationId: 9, firstName: 'Paul', lastName: 'Roth', ...silent, status: 'pending', linkActive: false, notified: false },
  ]

  it('follow the flags of the rows when other fields say otherwise', async () => {
    organizerPage(weekend, overviewOf(contrary))
    expect(await screen.findByRole('button', { name: 'Remind 2 members' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Notify line-up (1)' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('Jonas Weber')
    expect(dialog.textContent).not.toContain('Paul Roth')
  })

  it('get no mail offered after the cancellation while the old overview still names them', async () => {
    organizerPage({ ...weekend, cancelled: true }, overviewOf(contrary))
    await rowOf('Jonas Weber')
    expect(screen.queryByRole('button', { name: /Remind|Notify/ })).toBeNull()
  })
})

describe('remind pending members', () => {
  const pending = { ...base, ...silent, status: 'pending' as const, changedBy: null, changedAt: null, remindable: true }
  const remindRows: OverviewRow[] = [
    base,
    { ...pending, invitationId: 7, firstName: 'Clara', lastName: 'Schmidt' },
    { ...pending, invitationId: 8, firstName: 'Jonas', lastName: 'Weber', mail: 'failed' },
    { ...pending, invitationId: 9, firstName: 'Paul', lastName: 'Roth', linkActive: false, remindable: false },
  ]
  const remindOverview = overviewOf(remindRows)

  it('names the members with a pending invitation and an active link in the summary', async () => {
    organizerPage(weekend, remindOverview)
    await screen.findByRole('region', { name: 'Responses' })
    expect(within(summary()).getByRole('button', { name: 'Remind 2 members' })).toBeTruthy()
  })

  it('sends nothing when the organizer goes back', async () => {
    const calls = remindCalls()
    organizerPage(weekend, remindOverview)
    await userEvent.click(await screen.findByRole('button', { name: 'Remind 2 members' }))
    const dialog = await screen.findByRole('dialog', { name: 'Remind members?' })
    expect(within(dialog).getByText('2 members receive a reminder by mail with a new link. Their old link stops working.')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([])
  })

  it('closes the dialog, reloads the overview and reports the count in a success alert', async () => {
    const calls = remindCalls()
    let loads = 0
    organizerPage(weekend, remindOverview)
    server.use(
      http.get('*/api/gatherings/5/overview', () => {
        loads += 1
        return HttpResponse.json(remindOverview)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Remind 2 members' }))
    const loadsBefore = loads
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toHaveLength(1)
    await waitFor(() => expect(loads).toBeGreaterThan(loadsBefore))
    const notice = await within(summary()).findByText('2 reminders sent.')
    expect(notice.closest('[role="status"]')).toBeTruthy()
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
  })

  it.each([
    ['deadlinePassed', () => refusal('gathering', 'deadlinePassed'), 'The deadline for responses has passed in the meantime.'],
    ['begun', () => refusal('gathering', 'begun'), 'This gathering has begun in the meantime.'],
    ['a code it does not know', () => refusal('gathering', 'eclipsed'), 'This was not accepted. Reload the page and try again.'],
    ['a deleted gathering', gone, 'This gathering no longer exists. To the gatherings'],
    ['a wrong address', () => new HttpResponse(null, { status: 403 }), 'Nothing is accepted from the address of this page. Tell the operator.'],
  ])('keeps the dialog open and names the reason when the server refuses with %s', async (_, answer, text) => {
    server.use(http.post('*/api/gatherings/5/reminders', answer))
    organizerPage(weekend, remindOverview)
    await userEvent.click(await screen.findByRole('button', { name: 'Remind 2 members' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe(text))
    expect(alert.querySelector('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('states the sent reminders in the language chosen afterwards', async () => {
    remindCalls()
    const { switchTo } = organizerPage(weekend, remindOverview)
    await userEvent.click(await screen.findByRole('button', { name: 'Remind 2 members' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Send reminders' }))
    await screen.findByText('2 reminders sent.')
    switchTo('de')
    expect(screen.getByText(deutsch('reminders-sent', { count: 2 }))).toBeTruthy()
  })

  it('returns the focus to "Send reminders" in the open dialog after a failed send', async () => {
    remindCalls(500)
    organizerPage(weekend, remindOverview)
    await userEvent.click(await screen.findByRole('button', { name: 'Remind 2 members' }))
    const dialog = await screen.findByRole('dialog')
    const send = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Send reminders' })
    await pressWithFocusOnBody(send)
    expect(await within(dialog).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBe(dialog)
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
  })

  async function sendHeldReminder() {
    const answer = heldSend('reminders')
    const { router } = organizerPage(weekend, remindOverview)
    const trigger = await screen.findByRole('button', { name: 'Remind 2 members' })
    await userEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Remind members?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(answer).toHaveLength(1))
    return { answer, dialog, trigger, router }
  }

  it('stays open on Escape during the send and closes once the server accepts', async () => {
    const { answer, dialog } = await sendHeldReminder()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await within(summary()).findByText('2 reminders sent.')).toBeTruthy()
  })

  it('locks "Back" and "Send reminders" during the send and stays open on "Back"', async () => {
    const { answer, dialog, trigger } = await sendHeldReminder()
    const back = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' })
    expect(back.disabled).toBe(true)
    expect(isLocked(within(dialog).getByRole('button', { name: 'Send reminders' }))).toBe(true)
    expect(isLocked(trigger)).toBe(false)
    await userEvent.click(back, { pointerEventsCheck: 0 })
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('stays open on a click outside during the send', async () => {
    const { answer, dialog } = await sendHeldReminder()
    await clickOutsideDialog()
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('shows a failed send after Escape during the send and closes on "Back" then', async () => {
    const { answer, dialog } = await sendHeldReminder()
    await userEvent.keyboard('{Escape}')
    answer[0]!(new HttpResponse(null, { status: 500 }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it.each([
    ['succeeds', () => HttpResponse.json({ count: 2 }, { status: 201 })],
    ['fails', () => new HttpResponse(null, { status: 500 })],
  ])('reminds nobody a second time when the organizer leaves the page and comes back before the send %s', async (_, respond) => {
    const { answer, router } = await sendHeldReminder()
    server.use(http.get('*/api/gatherings/6', () => HttpResponse.json({ ...weekend, id: 6, title: 'Concert' })))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '6' } }))
    await screen.findByRole('heading', { level: 1, name: 'Concert' })
    expect(isLocked(await screen.findByRole('button', { name: 'Remind 2 members' }))).toBe(false)
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const button = await screen.findByRole('button', { name: 'Remind 2 members' })
    expect(isLocked(button)).toBe(true)
    await userEvent.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
    answer[0]!(respond())
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Remind 2 members' }))).toBe(false))
    expect(answer).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Remind 2 members' }))
    const dialog = await screen.findByRole('dialog', { name: 'Remind members?' })
    expect(within(dialog).getByRole('alert').textContent).toBe('')
  })

  it('offers no reminder when nobody is pending with an active link', async () => {
    organizerPage(weekend, overviewOf([base, remindRows[3]!]))
    await rowOf('Anna Becker')
    expect(screen.queryByRole('button', { name: /Remind/ })).toBeNull()
  })

  it.each([
    ['cancelled', { ...weekend, cancelled: true }],
    ['ended', { ...weekend, begun: true, ended: true }],
    ['begun', { ...weekend, begun: true }],
    ['deadline passed', { ...weekend, responseDeadlineDays: 8, lastDayToAnswer: '2027-03-04', deadlinePassed: true }],
  ])('offers no reminder for a %s gathering', async (_, gathering) => {
    organizerPage(gathering, remindOverview)
    await rowOf('Anna Becker')
    expect(screen.queryByRole('button', { name: /Remind/ })).toBeNull()
  })
})

describe('deadline on the page of the gathering', () => {
  it('names the last day to answer while the deadline lies ahead', async () => {
    organizerPage({ ...weekend, responseDeadlineDays: 8, lastDayToAnswer: '2027-03-04' })
    expect(await screen.findByText('Last day to answer: Mar 4, 2027')).toBeTruthy()
    expect(deutsch('gathering-deadline-ahead', { day: '04.03.2027' })).toBe('Letzter Tag für Antworten: 04.03.2027')
  })

  it('says that responses closed once the deadline has passed', async () => {
    organizerPage({ ...weekend, responseDeadlineDays: 8, lastDayToAnswer: '2027-03-04', deadlinePassed: true })
    expect(await screen.findByText('Responses closed after Mar 4, 2027.')).toBeTruthy()
  })

  it('names no deadline without one', async () => {
    organizerPage()
    await rowOf('Anna Becker')
    expect(screen.queryByText(/Last day to answer|Responses closed/)).toBeNull()
  })
})

const downloadFailure = 'The server did not answer. Try again in a moment.'
const csvFileName = 'Süd & Nord 2027-03-12.csv'

function csvFile(name = csvFileName) {
  return new HttpResponse('\uFEFFName\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="S_d _ Nord 2027-03-12.csv"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  })
}

function recordSavedFiles() {
  const files: Blob[] = []
  const savedNames: string[] = []
  Object.assign(URL, {
    createObjectURL: (file: Blob) => {
      files.push(file)
      return 'blob:overview'
    },
    revokeObjectURL: () => {},
  })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    savedNames.push(this.download)
  })
  onTestFinished(() => click.mockRestore())
  return { files, names: savedNames }
}

function answerDownload(answer: () => Response | Promise<Response>, gatheringId = 5) {
  const requests: string[] = []
  server.use(
    http.get(`*/api/gatherings/${gatheringId}/overview.csv`, ({ request }) => {
      requests.push(request.url)
      return answer()
    }),
  )
  return requests
}

function recordPresses() {
  const taken: boolean[] = []
  const record = (event: Event) => {
    taken.push(event.defaultPrevented)
    event.preventDefault()
  }
  window.addEventListener('click', record)
  onTestFinished(() => window.removeEventListener('click', record))
  return taken
}

function recordDownloadAnswers() {
  const fetched = vi.spyOn(globalThis, 'fetch')
  onTestFinished(() => fetched.mockRestore())
  return async () => {
    const download = fetched.mock.calls.findIndex(([address]) => typeof address === 'string' && address.includes('/overview.csv'))
    expect(download).toBeGreaterThanOrEqual(0)
    await act(async () => {
      await fetched.mock.results[download]!.value
    })
  }
}

function controlTimeLimit() {
  const limits: AbortController[] = []
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
    const limit = new AbortController()
    limits.push(limit)
    return limit.signal
  })
  onTestFinished(() => timeout.mockRestore())
  return { timeout, reach: () => limits.at(-1)!.abort(new DOMException('The limit is over', 'TimeoutError')) }
}

async function pageWithOtherGatheringInHistory() {
  organizerHandlers()
  server.use(http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(params.id === '6' ? { ...weekend, id: 6, title: 'Concert' } : weekend)))
  const { router } = renderApp('/gatherings/6')
  await screen.findByRole('heading', { level: 1, name: 'Concert' })
  await screen.findByRole('link', { name: 'Download CSV' })
  await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
  await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
  return {
    goToOther: async () => {
      act(() => router.history.back())
      await screen.findByRole('heading', { level: 1, name: 'Concert' })
    },
    returnToFirst: async () => {
      act(() => router.history.forward())
      await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    },
  }
}

describe('download the overview', () => {

  const notice = 'The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.'

  it('offers the link with the notice next to it', async () => {
    const { container } = organizerPage()
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    expect(link.getAttribute('href')).toBe('/api/gatherings/5/overview.csv?language=en')
    expect(link.getAttribute('aria-describedby')).toBe(screen.getByText(notice).id)
    expect(await violations(container)).toEqual([])
  })

  it('names the German language in the address', async () => {
    germanPage(weekend)
    expect((await screen.findByRole('link', { name: 'CSV herunterladen' })).getAttribute('href')).toBe('/api/gatherings/5/overview.csv?language=de')
    expect(
      screen.getByText('Die Datei enthält personenbezogene Daten. Sie wird nicht automatisch gelöscht, also lösche sie, sobald du sie nicht mehr brauchst.'),
    ).toBeTruthy()
  })

  it.each([
    ['cancelled', { ...weekend, cancelled: true }],
    ['ended', { ...weekend, begun: true, ended: true }],
  ])('keeps the link for a %s gathering', async (_, gathering) => {
    organizerPage(gathering)
    expect(await screen.findByRole('link', { name: 'Download CSV' })).toBeTruthy()
    expect(screen.getByText(notice)).toBeTruthy()
  })

  it('saves the file with its byte order mark under the name with umlauts that the server gives', async () => {
    const saved = recordSavedFiles()
    organizerPage()
    answerDownload(csvFile)
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect([...new Uint8Array(await saved.files[0]!.arrayBuffer())].slice(0, 3)).toEqual([0xef, 0xbb, 0xbf])
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it.each(['ctrlKey', 'metaKey', 'shiftKey'])('leaves a press with %s to the browser, which opens the link in a new tab or window', async (key) => {
    organizerPage()
    const requests = answerDownload(csvFile)
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    const taken = recordPresses()
    fireEvent.click(link, { [key]: true })
    expect(taken).toEqual([false])
    expect(requests).toEqual([])
  })

  it('keeps the alert of an earlier failure on a press with a modifier key', async () => {
    organizerPage()
    const requests = answerDownload(() => new HttpResponse(null, { status: 500 }))
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await screen.findByText(downloadFailure)
    const taken = recordPresses()
    fireEvent.click(link, { ctrlKey: true })
    expect(taken).toEqual([false])
    expect(screen.getByText(downloadFailure)).toBeTruthy()
    expect(requests).toHaveLength(1)
  })

  it('sends one request for two presses before the server answers', async () => {
    const saved = recordSavedFiles()
    organizerPage()
    const gate: { open?: () => void } = {}
    const opened = new Promise<void>((resolve) => {
      gate.open = resolve
    })
    const requests = answerDownload(async () => {
      await opened
      return csvFile()
    })
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await userEvent.click(link)
    gate.open?.()
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect(requests).toHaveLength(1)
  })

  it.each([
    ['a deleted gathering', gone, 'This gathering no longer exists.'],
    ['a fault of the server', failure, failedText],
    ['a fault without an identifier', () => new HttpResponse('<h1>Down</h1>', { status: 500 }), downloadFailure],
    ['a failed connection', () => HttpResponse.error(), downloadFailure],
    ['an answer without a file name', () => new HttpResponse('<h1>Sign in</h1>', { headers: { 'Content-Type': 'text/html' } }), downloadFailure],
  ])('keeps search and rows and shows the alert after %s', async (_, answer, text) => {
    const saved = recordSavedFiles()
    const { container, router } = organizerPage()
    await rowOf('Anna Becker')
    await userEvent.type(screen.getByRole('searchbox'), 'Anna')
    const link = screen.getByRole('link', { name: 'Download CSV' })
    const region = link.parentElement!.parentElement!.querySelector('[role="alert"]')!
    expect(region.textContent).toBe('')
    answerDownload(answer)
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    link.focus()
    await userEvent.keyboard('{Enter}')
    const message = await screen.findByText(text)
    expect(message.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(message.closest('[role="alert"]')).toBe(region)
    expect(document.activeElement).toBe(link)
    expect(saved.names).toEqual([])
    expect(router.state.location.pathname).toBe('/gatherings/5')
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('Anna')
    expect(names()).toEqual(['Anna Becker'])
    expect(await violations(container)).toEqual([])
  })

  it('opens the sign-in page without an alert or a lost change when the download shows the end of the session', async () => {
    const saved = recordSavedFiles()
    const { router } = organizerPage()
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    answerDownload(() => new HttpResponse(null, { status: 401 }))
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    const alerts = recordAlerts()
    await userEvent.click(link)
    expect((await screen.findByText('You are signed out. Sign in again.')).parentElement!.textContent).toBe('You are signed out. Sign in again.')
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(saved.names).toEqual([])
    expect([...alerts]).toEqual([])
  })

  it('opens the sign-in page from another page when a late download shows the end of the session and names no failure after a return', async () => {
    const { router, queryClient } = organizerPage()
    server.use(http.get('*/api/organizers', () => HttpResponse.json([])))
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    const download = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(download.handler)
    await userEvent.click(link)
    await download.asked()
    await act(() => router.navigate({ to: '/members' }))
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    const alerts = recordAlerts()
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    download.answer(new HttpResponse(null, { status: 401 }))
    await screen.findByText('You are signed out. Sign in again.')
    expect(rememberedPage(router)).toBe('/members')
    organizerHandlers()
    await queryClient.resetQueries({ queryKey: sessionQueryOptions().queryKey })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await rowOf('Anna Becker')
    expect([...alerts]).toEqual([])
  })

  it('removes the alert on the next press and saves the file once the server answers with it', async () => {
    const saved = recordSavedFiles()
    organizerPage()
    answerDownload(() => new HttpResponse(null, { status: 500 }))
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await screen.findByText(downloadFailure)
    const gate: { open?: () => void } = {}
    const opened = new Promise<void>((resolve) => {
      gate.open = resolve
    })
    answerDownload(async () => {
      await opened
      return csvFile()
    })
    await userEvent.click(link)
    expect(screen.queryByText(downloadFailure)).toBeNull()
    gate.open?.()
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it('shows no alert of an earlier failure on another gathering', async () => {
    const { goToOther } = await pageWithOtherGatheringInHistory()
    answerDownload(() => new HttpResponse(null, { status: 500 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await screen.findByText(downloadFailure)
    await goToOther()
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it('downloads the file of another gathering while the download of the first one runs', async () => {
    const saved = recordSavedFiles()
    const { goToOther } = await pageWithOtherGatheringInHistory()
    const first = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(first.handler)
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await first.asked()
    await goToOther()
    const requests = answerDownload(() => csvFile('Concert.csv'), 6)
    const answered = recordDownloadAnswers()
    await userEvent.click(screen.getByRole('link', { name: 'Download CSV' }))
    expect(vi.mocked(fetch).mock.calls.map(([address]) => address)).toContain('/api/gatherings/6/overview.csv?language=en')
    await answered()
    await waitFor(() => expect(saved.names).toEqual(['Concert.csv']))
    expect(requests).toHaveLength(1)
    first.answer(csvFile())
    await waitFor(() => expect(saved.names).toEqual(['Concert.csv', csvFileName]))
  })

  it('shows the late failure of a download on its own gathering and not on another one', async () => {
    const { goToOther, returnToFirst } = await pageWithOtherGatheringInHistory()
    const first = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(first.handler)
    const answered = recordDownloadAnswers()
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await first.asked()
    await goToOther()
    first.answer(new HttpResponse(null, { status: 500 }))
    await answered()
    expect(screen.queryByText(downloadFailure)).toBeNull()
    await returnToFirst()
    await screen.findByText(downloadFailure)
  })

  it('announces no failure that shows from the opening of the overview, but the failure of the next press', async () => {
    const { goToOther, returnToFirst } = await pageWithOtherGatheringInHistory()
    answerDownload(() => new HttpResponse(null, { status: 500 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    expect((await screen.findByText(downloadFailure)).closest('[role="alert"]')).not.toBeNull()
    await goToOther()
    await returnToFirst()
    expect((await screen.findByText(downloadFailure)).closest('[role="alert"]')).toBeNull()
    const next = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(next.handler)
    const link = screen.getByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await next.asked()
    const region = link.parentElement!.parentElement!.querySelector('[role="alert"]')!
    expect(region.textContent).toBe('')
    next.answer(new HttpResponse(null, { status: 500 }))
    expect((await screen.findByText(downloadFailure)).closest('[role="alert"]')).toBe(region)
  })

  it('shows no alert of an earlier failure to another organizer who signs in afterwards', async () => {
    organizerPage()
    answerDownload(() => new HttpResponse(null, { status: 500 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await screen.findByText(downloadFailure)
    cleanup()
    organizerHandlers()
    server.use(getCurrentSessionMockHandler({ id: 10, firstName: 'Grace', lastName: 'Hopper' }))
    renderApp('/gatherings/5')
    await screen.findByRole('link', { name: 'Download CSV' })
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it('starts no second download after a return to the gathering whose download still runs', async () => {
    const saved = recordSavedFiles()
    const { goToOther, returnToFirst } = await pageWithOtherGatheringInHistory()
    const first = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(first.handler)
    const fetched = vi.spyOn(globalThis, 'fetch')
    onTestFinished(() => fetched.mockRestore())
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await first.asked()
    await goToOther()
    await returnToFirst()
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    expect(fetched.mock.calls.filter(([address]) => address === '/api/gatherings/5/overview.csv?language=en')).toHaveLength(1)
    first.answer(csvFile())
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
  })

  it('saves the file of the first gathering on another one when it arrives late', async () => {
    const saved = recordSavedFiles()
    const { goToOther } = await pageWithOtherGatheringInHistory()
    const first = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(first.handler)
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await first.asked()
    await goToOther()
    first.answer(csvFile())
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it('ends a download without an answer at the limit and downloads again on the next press', async () => {
    const saved = recordSavedFiles()
    const limit = controlTimeLimit()
    organizerPage()
    const stalled = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(stalled.handler)
    await rowOf('Anna Becker')
    await userEvent.type(screen.getByRole('searchbox'), 'Anna')
    const link = screen.getByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await stalled.asked()
    expect(limit.timeout.mock.calls).toEqual([[30_000]])
    expect(screen.queryByText(downloadFailure)).toBeNull()
    limit.reach()
    await screen.findByText(downloadFailure)
    expect(saved.names).toEqual([])
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('Anna')
    expect(names()).toEqual(['Anna Becker'])
    const requests = answerDownload(csvFile)
    await userEvent.click(link)
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect(requests).toHaveLength(1)
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })

  it('ends a download at the limit when the file stalls after its first bytes', async () => {
    const saved = recordSavedFiles()
    const limit = controlTimeLimit()
    organizerPage()
    const { headers } = csvFile()
    answerDownload(() => new HttpResponse(new ReadableStream({ start: (body) => body.enqueue(new TextEncoder().encode('Name')) }), { headers }))
    const answered = recordDownloadAnswers()
    await userEvent.click(await screen.findByRole('link', { name: 'Download CSV' }))
    await answered()
    expect(limit.timeout.mock.calls).toEqual([[30_000]])
    expect(screen.queryByText(downloadFailure)).toBeNull()
    limit.reach()
    await screen.findByText(downloadFailure)
    expect(saved.names).toEqual([])
    answerDownload(csvFile)
    await userEvent.click(screen.getByRole('link', { name: 'Download CSV' }))
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
    expect(screen.queryByText(downloadFailure)).toBeNull()
  })
})

function notifyCalls(status = 201) {
  const calls: string[] = []
  server.use(
    http.post('*/api/gatherings/5/notifications', ({ request }) => {
      calls.push(request.url)
      return status === 201 ? HttpResponse.json({ count: 4 }, { status }) : HttpResponse.json({ errors: [] }, { status })
    }),
  )
  return calls
}

describe('notify members', () => {
  const inProject: Gathering = { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }
  const waiting = { ...base, ...silent, status: 'pending' as const, changedBy: null, changedAt: null, linkActive: false, notified: false, notifiable: true, mail: null }
  const people = [
    ['Clara', 'Schmidt'],
    ['Jonas', 'Weber'],
    ['Paul', 'Roth'],
    ['Lea', 'Vogel'],
    ['Mia', 'Hahn'],
    ['Nils', 'Kurz'],
    ['Ole', 'Berg'],
    ['Pia', 'Brandt'],
    ['Rita', 'Engel'],
    ['Sven', 'Falk'],
    ['Tim', 'Gross'],
    ['Uta', 'Haas'],
    ['Vera', 'Iser'],
  ]
  const notifyRows = (waitingCount: number): OverviewRow[] => [
    base,
    ...Array.from(people.slice(0, waitingCount), ([firstName, lastName], index) => ({ ...waiting, invitationId: 20 + index, firstName: firstName!, lastName: lastName! })),
    { ...waiting, invitationId: 40, firstName: 'Erik', lastName: 'Still', active: false, notifiable: false },
  ]

  /** The rows of four waiting members after the active ones were notified. */
  function afterNotifying(): OverviewRow[] {
    const notified = notifyRows(4)
    for (const row of notified) Object.assign(row, { notified: row.active, notifiable: false })
    return notified
  }

  function projectPage(gathering: Gathering = inProject, shown: Overview = overviewOf(notifyRows(4))) {
    return organizerPage(gathering, shown)
  }

  it('names the active members who are not notified yet in a primary button', async () => {
    const { container } = projectPage()
    await screen.findByRole('region', { name: 'Responses' })
    const button = within(summary()).getByRole('button', { name: 'Notify line-up (4)' })
    expect(button.getAttribute('data-variant')).toBe('default')
    expect(screen.getAllByRole('button').filter((candidate) => candidate.getAttribute('data-variant') === 'default')).toEqual([button])
    expect(await violations(container)).toEqual([])
    expect(deutsch('notify-members', { count: 4 })).toBe('Mitwirkende benachrichtigen (4)')
    expect(deutsch('notify-members', { count: 1 })).toBe('Mitwirkende benachrichtigen (1)')
  })

  it('names one member', async () => {
    projectPage(inProject, overviewOf(notifyRows(1)))
    expect(await screen.findByRole('button', { name: 'Notify line-up (1)' })).toBeTruthy()
  })

  it('offers no button while everyone active is notified', async () => {
    projectPage(inProject, overviewOf(notifyRows(0)))
    await rowOf('Anna Becker')
    expect(screen.queryByRole('button', { name: /Notify/ })).toBeNull()
  })

  it.each([
    ['cancelled', { ...inProject, cancelled: true }],
    ['ended', { ...inProject, begun: true, ended: true }],
  ])('offers no button for a %s gathering', async (_, gathering) => {
    projectPage(gathering)
    await rowOf('Anna Becker')
    expect(screen.queryByRole('button', { name: /Notify/ })).toBeNull()
  })

  it('asks with the names and starts on "Back", so that Enter sends nothing', async () => {
    const calls = notifyCalls()
    projectPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notify the line-up?' })
    expect(within(dialog).getByText('4 members of the line-up receive the invitation to Rehearsal weekend by mail.')).toBeTruthy()
    expect(within(dialog).getByText('Clara Schmidt, Jonas Weber, Paul Roth, and Lea Vogel')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Notify' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Back' })))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([])
    expect(deutsch('notify-title')).toBe('Mitwirkende benachrichtigen?')
    expect(deutsch('notify-text', { count: 4, title: 'Probe' })).toBe('4 Mitwirkende bekommen die Einladung zum Treffen Probe per Mail.')
    expect(deutsch('notify-send')).toBe('Benachrichtigen')
  })

  it('closes with Escape and returns the focus to its button', async () => {
    const calls = notifyCalls()
    projectPage()
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (4)' })
    await userEvent.click(trigger)
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(calls).toEqual([])
  })

  it('puts more than twelve names behind "Show names"', async () => {
    projectPage(inProject, overviewOf(notifyRows(13)))
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (13)' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByText(/Vera Iser/)).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show names' }))
    expect(within(dialog).getByText(/Clara Schmidt, .*and Vera Iser/)).toBeTruthy()
    expect(deutsch('notify-show-names')).toBe('Namen zeigen')
  })

  it('reloads the overview and puts the focus on the notice once the server accepts', async () => {
    const calls = notifyCalls()
    projectPage()
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json(overviewOf(calls.length > 0 ? afterNotifying() : notifyRows(4)))))
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toHaveLength(1)
    const notice = await within(summary()).findByText('4 members of the line-up notified.')
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(screen.queryByRole('button', { name: /Notify/ })).toBeNull()
    expect(within(await rowOf('Clara Schmidt')).queryByText('not notified yet')).toBeNull()
    expect(deutsch('notify-sent', { count: 4 })).toBe('4 Mitwirkende benachrichtigt.')
    expect(deutsch('notify-sent', { count: 1 })).toBe('Ein Mitwirkender benachrichtigt.')
  })

  it('leaves the focus where it went before the closing dialog returns it', async () => {
    projectPage()
    const search = await screen.findByRole('searchbox', { name: 'Search name' })
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    const returnFocus = vi.fn<() => void>(() => search.focus())
    screen.getByRole('dialog').addEventListener('focusScope.autoFocusOnUnmount', returnFocus)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(returnFocus).toHaveBeenCalledOnce())
    expect(document.activeElement).toBe(search)
  })

  it('moves the focus to the heading and not to the notice when "Try again" works after a failed reload', async () => {
    const calls = notifyCalls()
    projectPage()
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (4)' })
    server.use(http.get('*/api/gatherings/5/overview', () => (calls.length > 0 ? failure() : HttpResponse.json(overviewOf(notifyRows(4))))))
    await userEvent.click(trigger)
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Notify' }))
    const notice = await within(summary()).findByText('4 members of the line-up notified.')
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json(overviewOf(afterNotifying()))))
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(trigger.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById('overview-answered')))
  })

  it('shows the notice as soon as its button is gone', async () => {
    const calls = notifyCalls()
    projectPage()
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json(overviewOf(calls.length > 0 ? afterNotifying() : notifyRows(4)))))
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Notify/ })).toBeNull())
    expect(within(summary()).queryByText('4 members of the line-up notified.')).toBeTruthy()
  })

  it('locks its button until the overview has reloaded and keeps it focusable', async () => {
    const calls = notifyCalls()
    const reloads: ((response: Response) => void)[] = []
    projectPage()
    server.use(
      http.get('*/api/gatherings/5/overview', () =>
        calls.length > 0 ? new Promise<Response>((resolve) => reloads.push(resolve)) : HttpResponse.json(overviewOf(notifyRows(4))),
      ),
    )
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (4)' })
    await userEvent.click(trigger)
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(reloads).toHaveLength(1))
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    await userEvent.click(trigger)
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    expect(screen.queryByRole('dialog')).toBeNull()
    reloads[0]!(HttpResponse.json(overviewOf(notifyRows(1))))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notify line-up (1)' }).hasAttribute('aria-disabled')).toBe(false))
  })

  it.each([
    ['a cancelled gathering', () => refusal('gathering', 'cancelled'), 'This gathering was cancelled in the meantime.'],
    ['a deleted gathering', gone, 'This gathering no longer exists. To the gatherings'],
    ['a fault of the server', failure, failedText],
  ])('keeps the dialog open and names %s', async (_, answer, text) => {
    server.use(http.post('*/api/gatherings/5/notifications', answer))
    projectPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe(text))
    expect(screen.getByRole('dialog')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (4)' })
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(trigger.hasAttribute('aria-disabled')).toBe(false)
  })

  it('returns the focus to "Notify" in the open dialog after a failed send and sends once on a double press', async () => {
    const answer = heldSend('notifications')
    projectPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Notify line-up (4)' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notify the line-up?' })
    const send = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Notify' })
    act(() => {
      send.click()
      send.click()
      send.blur()
    })
    await waitFor(() => expect(answer).toHaveLength(1))
    answer[0]!(new HttpResponse(null, { status: 500 }))
    expect(await within(dialog).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBe(dialog)
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
    expect(answer).toHaveLength(1)
  })

  async function sendHeldNotification() {
    const answer = heldSend('notifications')
    projectPage()
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (4)' })
    await userEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Notify the line-up?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(answer).toHaveLength(1))
    return { answer, dialog, trigger }
  }

  it('stays open on Escape during the send and closes once the server accepts', async () => {
    const { answer, dialog } = await sendHeldNotification()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 4 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await within(summary()).findByText('4 members of the line-up notified.')).toBeTruthy()
  })

  it('locks "Back" and "Notify" during the send and stays open on "Back"', async () => {
    const { answer, dialog } = await sendHeldNotification()
    const back = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' })
    expect(back.disabled).toBe(true)
    expect(isLocked(within(dialog).getByRole('button', { name: 'Notify' }))).toBe(true)
    await userEvent.click(back, { pointerEventsCheck: 0 })
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 4 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('stays open on a click outside during the send', async () => {
    const { answer, dialog } = await sendHeldNotification()
    await clickOutsideDialog()
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 4 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('shows a failed send after Escape during the send and returns the focus on "Back" then', async () => {
    const { answer, dialog, trigger } = await sendHeldNotification()
    await userEvent.keyboard('{Escape}')
    answer[0]!(new HttpResponse(null, { status: 500 }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('marks a row that is not notified without a warning or a way to resend', async () => {
    projectPage(inProject, overviewOf([...notifyRows(1), { ...waiting, invitationId: 50, firstName: 'Ida', lastName: 'Kant', status: 'accepted', beds: 'none', car: 'none' }]))
    const row = await rowOf('Clara Schmidt')
    expect(within(row).getByText('Pending')).toBeTruthy()
    const line = within(row).getByText('not notified yet')
    expect(line.className).toContain('text-muted-foreground')
    expect(within(row).queryByText('link revoked')).toBeNull()
    expect(within(row).queryByRole('button', { name: /^Send/ })).toBeNull()
    expect(row.querySelector('[data-slot="sign"]')).toBeNull()
    const answered = await rowOf('Ida Kant')
    expect(within(answered).getByText('Accepted')).toBeTruthy()
    expect(within(answered).getByText('not notified yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Notify line-up (2)' })).toBeTruthy()
    expect(deutsch('notify-not-notified')).toBe('noch nicht benachrichtigt')
  })

  it('marks an inactive member in a project', async () => {
    projectPage()
    expect(within(await rowOf('Erik Still')).getByText('Inactive')).toBeTruthy()
    expect(within(await rowOf('Clara Schmidt')).queryByText('Inactive')).toBeNull()
  })

  it('counts only the rows marked as remindable for the reminder in a project', async () => {
    const pending = { ...base, ...silent, status: 'pending' as const, changedBy: null, changedAt: null, remindable: true }
    projectPage(
      inProject,
      overviewOf([
        { ...pending, invitationId: 60, firstName: 'Clara', lastName: 'Schmidt' },
        { ...pending, invitationId: 61, firstName: 'Jonas', lastName: 'Weber' },
        { ...pending, invitationId: 62, firstName: 'Paul', lastName: 'Roth', notified: false, linkActive: false, remindable: false, notifiable: true, mail: null },
        { ...pending, invitationId: 63, firstName: 'Erik', lastName: 'Still', active: false, remindable: false },
      ]),
    )
    expect(await screen.findByRole('button', { name: 'Remind 2 members' })).toBeTruthy()
  })
})

type RenderedApp = Pick<ReturnType<typeof renderApp>, 'router' | 'queryClient'>

const project = { id: 7, name: 'Weihnachtsoratorium' }
const inProject: Gathering = { ...weekend, projectIds: [7], projects: [project] }

function handlersOfOtherPages() {
  const listed = { ...project, description: null, firstDay: null, lastDay: null, gatheringCount: 1, past: false }
  server.use(
    getReadSettingsMockHandler({ settings: [], mailPasswordSet: true }),
    getListProjectsMockHandler([]),
    getGetGatheringCountsMockHandler(pendingInvitations(6)),
    getListGatheringsMockHandler({ upcoming: [{ gathering: weekend, counts: pendingInvitations(6) }], past: [], projects: [] }),
    getGetProjectMockHandler(listed),
    getListLineUpMockHandler([]),
    getListAskedMockHandler([]),
    getListShortlistMockHandler([]),
    getListProjectGatheringsMockHandler({ upcoming: [{ gathering: inProject, counts: pendingInvitations(6), otherProjects: [] }], pastAndCancelled: [] }),
  )
}

function overviewState() {
  const more = screen.getByRole('button', { name: /^More filters/ })
  return {
    search: screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search name' }).value,
    status: screen.getByRole('radio', { checked: true }).textContent,
    chips: screen
      .queryAllByRole('button', { pressed: true })
      .filter((button) => !button.closest('[data-slot=staffing]'))
      .map((chip) => chip.textContent),
    moreFilters: more.getAttribute('aria-expanded') === 'true' ? 'open' : 'closed',
    sort: screen.getByRole('combobox', { name: 'Sort by' }).textContent,
    group: screen.getByRole('combobox', { name: 'Group by' }).textContent,
    names: names(),
  }
}

const everyone = ['Anna Becker', 'Sophie Graf', 'Lena Wolf', 'Ben Kraus', 'Moritz Lange', 'Paul Ernst']
const untouched = { search: '', status: 'All 6', chips: [], moreFilters: 'closed', sort: 'Name', group: 'Section', names: everyone }
const narrowed = { search: 'Becker', status: 'Accepted 3', chips: ['Alto 3', 'Needs beds 2', 'With car 2'], moreFilters: 'open', sort: 'Arrival', group: 'Status', names: ['Anna Becker'] }

async function openNarrowed(gathering: Gathering = weekend) {
  organizerHandlers(gathering, sectionedOverview)
  handlersOfOtherPages()
  const app = renderApp('/gatherings/5')
  await rowOf('Anna Becker')
  await openFilters()
  for (const name of ['Alto 3', 'Needs beds 2', 'With car 2']) await userEvent.click(screen.getByRole('button', { name }))
  await userEvent.click(screen.getByRole('radio', { name: 'Accepted 3' }))
  await chooseOption(screen.getByRole('combobox', { name: 'Sort by' }), 'Arrival')
  await chooseOption(screen.getByRole('combobox', { name: 'Group by' }), 'Status')
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search name' }), 'Becker')
  expect(overviewState()).toEqual(narrowed)
  return app
}

async function openPending(gathering: Gathering, ...handlers: RequestHandler[]) {
  organizerHandlers(gathering)
  handlersOfOtherPages()
  server.use(...handlers, getOverviewMockHandler(sectionedOverview))
  renderApp('/gatherings/5')
  await rowOf('Anna Becker')
  await userEvent.click(screen.getByRole('radio', { name: 'Pending 2' }))
  expect(names()).toEqual(['Sophie Graf', 'Paul Ernst'])
}

async function openInvitation(name: string) {
  await userEvent.click(await screen.findByRole('link', { name }))
  await screen.findByRole('heading', { level: 1, name: `Invitation of ${name}` })
}

async function chooseInBreadcrumbs(name: string) {
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Parent pages' })).getByRole('link', { name }))
}

async function overviewShows(title = 'Rehearsal weekend') {
  await screen.findByRole('heading', { level: 1, name: title })
  await screen.findByRole('searchbox', { name: 'Search name' })
}

async function openFormOfGathering() {
  await userEvent.click(screen.getByRole('link', { name: 'Edit gathering' }))
  await screen.findByRole('heading', { level: 1, name: 'Edit Rehearsal weekend' })
}

async function visitFormOfGathering() {
  await openFormOfGathering()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await overviewShows()
}

describe('return to the overview', () => {

  it.each<[string, string, (app: RenderedApp) => Promise<void>]>([
    [
      'the breadcrumbs of an invitation',
      'Rehearsal weekend',
      async () => {
        await openInvitation('Anna Becker')
        await chooseInBreadcrumbs('Rehearsal weekend')
      },
    ],
    [
      'Back in the browser',
      'Rehearsal weekend',
      async ({ router }) => {
        await openInvitation('Anna Becker')
        act(() => router.history.back())
      },
    ],
    [
      '"Cancel" in the form of the gathering',
      'Rehearsal weekend',
      async () => {
        await openFormOfGathering()
        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      },
    ],
    [
      '"Save" in the form of the gathering',
      'Choir weekend',
      async () => {
        const renamed = { ...weekend, title: 'Choir weekend' }
        server.use(
          http.put('*/api/gatherings/5', () => {
            server.use(getGetGatheringMockHandler(renamed))
            return HttpResponse.json(renamed)
          }),
        )
        await openFormOfGathering()
        const title = screen.getByLabelText('Title')
        await userEvent.clear(title)
        await userEvent.type(title, 'Choir weekend')
        await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      },
    ],
  ])('keeps search, filters, "More filters", sorting and grouping on %s', async (_way, title, leaveAndReturn) => {
    const app = await openNarrowed()
    await leaveAndReturn(app)
    await overviewShows(title)
    expect(overviewState()).toEqual(narrowed)
  })

  it('shows every row after a reset between two returns', async () => {
    await openNarrowed()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search name' }), 'xyz')
    await visitFormOfGathering()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    await visitFormOfGathering()
    expect(overviewState()).toMatchObject({ search: '', status: 'All 6', chips: [] })
    expect(names()).toHaveLength(6)
  })

  it('keeps "Pending" after a member was taken off the gathering', async () => {
    let shown = sectionedOverview
    const sophie = { invitationId: 5, memberId: 5, firstName: 'Sophie', lastName: 'Graf', sectionId: 1, active: true, status: 'pending' as const, notified: true, takenOut: false }
    await openPending(
      inProject,
      getOverviewMockHandler(() => shown),
      getListLineUpAtMockHandler([sophie]),
      http.post('*/api/gatherings/5/line-up', () => {
        shown = { ...overviewOf(sectioned.filter((row) => row.invitationId !== 5)), sections }
        return HttpResponse.json({ takenOff: 1, takenBack: 0 })
      }),
    )
    await openInvitation('Sophie Graf')
    await confirmQuestion('Take off this gathering: Sophie Graf', 'Take off this gathering')
    expect(await screen.findByText('Sophie Graf was taken off this gathering.')).toBeTruthy()
    await waitFor(() => expect(names()).toEqual(['Paul Ernst']))
    expect(overviewState().status).toBe('Pending 1')
  })

  it('keeps "Pending" after members were invited and lists the new one', async () => {
    let shown = { ...sectionedOverview, leftToInvite: 1 }
    await openPending(
      weekend,
      getOverviewMockHandler(() => shown),
      getListInvitationsMockHandler([{ id: 5, memberId: 5, firstName: 'Sophie', lastName: 'Graf', linkActive: true, notified: true, mail: 'sent' }]),
      getListMembersMockHandler([{ id: 9, firstName: 'Clara', lastName: 'Neu', mail: 'clara@example.org', language: 'en', active: true, sectionId: 1 }]),
      http.post('*/api/gatherings/5/invitations', () => {
        shown = { ...overviewOf([...sectioned, { ...sectioned[4]!, invitationId: 9, firstName: 'Clara', lastName: 'Neu' }]), sections }
        return HttpResponse.json({ count: 1 }, { status: 201 })
      }),
    )
    await userEvent.click(await screen.findByRole('link', { name: 'Invite more members' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara Neu/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByText('One member invited.')).toBeTruthy()
    await waitFor(() => expect(names()).toEqual(['Sophie Graf', 'Clara Neu', 'Paul Ernst']))
    expect(overviewState().status).toBe('Pending 3')
  })

  it.each([
    ['link', 'Cancel', 'gathering', 'Set the line-up at this gathering', 'Line-up at Rehearsal weekend'],
    ['button', 'Save', 'gathering', 'Set the line-up at this gathering', 'Line-up at Rehearsal weekend'],
    ['link', 'Cancel', 'project', 'Set line-up', 'Line-up of Weihnachtsoratorium'],
    ['button', 'Save', 'project', 'Set line-up', 'Line-up of Weihnachtsoratorium'],
  ])('keeps "Pending" on the %s "%s" in the line-up of the %s', async (role, way, _page, link, heading) => {
    await openPending(inProject)
    await userEvent.click(await screen.findByRole('link', { name: link }))
    await screen.findByRole('heading', { level: 1, name: heading })
    await userEvent.click(screen.getByRole(role, { name: way }))
    await overviewShows()
    expect(overviewState()).toEqual({ ...untouched, status: 'Pending 2', names: ['Sophie Graf', 'Paul Ernst'] })
  })

  it('keeps the search out of every address, state of the history and storage of the browser', async () => {
    organizerHandlers()
    handlersOfOtherPages()
    const history = createMemoryHistory({ initialEntries: ['/gatherings/5'] })
    const visited: string[] = []
    history.subscribe(({ location }) => visited.push(JSON.stringify(location)))
    renderApp(history)
    await rowOf('Anna Becker')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search name' }), 'becker')
    await openInvitation('Anna Becker')
    await chooseInBreadcrumbs('Rehearsal weekend')
    await overviewShows()
    expect(overviewState().search).toBe('becker')
    expect(visited).toHaveLength(2)
    expect(visited.join().toLowerCase()).not.toContain('becker')
    expect(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).toLowerCase()).not.toContain('becker')
  })

  it('drops the chip of a section that was deleted in the meantime', async () => {
    let shown: Overview = sectionedOverview
    organizerHandlers()
    handlersOfOtherPages()
    server.use(getOverviewMockHandler(() => shown))
    const { queryClient } = renderApp('/gatherings/5')
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Alto 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Bass 2' }))
    await openInvitation('Ben Kraus')
    shown = { ...overviewOf(sectioned.map((row) => (row.sectionId === 1 ? { ...row, sectionId: null } : row))), sections: sections.slice(1) }
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(5) })
    await chooseInBreadcrumbs('Rehearsal weekend')
    await waitFor(() => expect(chips()).toEqual(['Bass 2', 'Tenor 0', 'No section 4']))
    expect(overviewState().chips).toEqual(['Bass 2'])
    expect(names()).toEqual(['Ben Kraus', 'Moritz Lange'])
  })

  it('drops the chip "No section" with the last section and leaves it off once a section exists again', async () => {
    let shown: Overview = sectionedOverview
    organizerHandlers()
    server.use(getOverviewMockHandler(() => shown))
    const { queryClient } = renderApp('/gatherings/5')
    const fetchAgain = () => act(() => queryClient.refetchQueries({ queryKey: getOverviewQueryKey(5) }))
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'No section 1' }))
    shown = overviewOf(sectioned.map((row) => ({ ...row, sectionId: null })))
    await fetchAgain()
    await waitFor(() => expect(screen.queryByRole('button', { name: /^No section/ })).toBeNull())
    expect(screen.getByText('6 invitations')).toBeTruthy()
    expect(names()).toHaveLength(6)
    shown = sectionedOverview
    await fetchAgain()
    await waitFor(() => expect(chips()).toContain('No section 1'))
    expect(overviewState()).toEqual({ ...untouched, moreFilters: 'open' })
  })

  it('leaves the chip "No section" off when it appears again', async () => {
    let shown: Overview = sectionedOverview
    organizerHandlers()
    server.use(getOverviewMockHandler(() => shown))
    const { queryClient } = renderApp('/gatherings/5')
    const fetchAgain = () => act(() => queryClient.refetchQueries({ queryKey: getOverviewQueryKey(5) }))
    await rowOf('Anna Becker')
    await openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'No section 1' }))
    expect(names()).toEqual(['Paul Ernst'])
    shown = { ...overviewOf([...sectioned.slice(0, 5), { ...sectioned[5]!, sectionId: 3 }]), sections }
    await fetchAgain()
    await waitFor(() => expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 1']))
    shown = sectionedOverview
    await fetchAgain()
    await waitFor(() => expect(chips()).toContain('No section 1'))
    expect(overviewState()).toEqual({ ...untouched, moreFilters: 'open' })
  })
})

describe('end of the kept overview', () => {
  it.each<[string, (app: RenderedApp) => Promise<void>]>([
    [
      'the gathering list',
      async () => {
        await chooseInBreadcrumbs('Gatherings')
        await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
      },
    ],
    [
      'the gathering list with the gathering in its address',
      async ({ router }) => {
        act(() => router.history.push('/gatherings?gathering=5'))
        await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
      },
    ],
    [
      'the page of a project',
      async () => {
        await userEvent.click(within(partOf()).getByRole('link', { name: 'Weihnachtsoratorium' }))
        await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
      },
    ],
  ])('shows the defaults when the gathering is opened from %s', async (_page, openPage) => {
    const app = await openNarrowed(inProject)
    await openPage(app)
    await userEvent.click(await screen.findByRole('link', { name: 'Rehearsal weekend' }))
    await overviewShows()
    expect(overviewState()).toEqual(untouched)
  })

  it('never shows the state of one gathering in the overview of another, nor after the way back', async () => {
    const { router, queryClient } = await openNarrowed()
    server.use(http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(params.id === '6' ? { ...weekend, id: 6, title: 'Concert' } : weekend)))
    await queryClient.prefetchQuery(getGetGatheringQueryOptions(6))
    await queryClient.prefetchQuery(getOverviewQueryOptions(6))
    const shownWithConcert: string[] = []
    const observer = new MutationObserver(() => {
      const search = screen.queryByRole<HTMLInputElement>('searchbox', { name: 'Search name' })
      if (search && screen.queryByRole('heading', { level: 1, name: 'Concert' })) shownWithConcert.push(`${search.value}, ${screen.getByRole('radio', { checked: true }).textContent}`)
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    onTestFinished(() => observer.disconnect())
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '6' } }))
    await overviewShows('Concert')
    expect(overviewState()).toEqual(untouched)
    expect([...new Set(shownWithConcert)]).toEqual([', All 6'])
    act(() => router.history.back())
    await overviewShows()
    expect(overviewState()).toEqual(untouched)
  })

  it('shows the defaults after a reload and keeps nothing but the shape of its skeleton in the storage of the browser', async () => {
    localStorage.clear()
    sessionStorage.clear()
    const { router } = await openNarrowed()
    expect([...Object.keys(localStorage), ...Object.keys(sessionStorage)]).toEqual(['adunata.skeleton-shape'])
    cleanup()
    renderApp(router.history)
    await overviewShows()
    expect(overviewState()).toEqual(untouched)
  })

  it.each<[string, (endAtServer: () => void) => Promise<void>]>([
    [
      'a sign-out',
      async (endAtServer) => {
        server.use(
          http.delete('*/api/session', () => {
            endAtServer()
            return new HttpResponse(null, { status: 204 })
          }),
        )
        await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
        await userEvent.click(await screen.findByRole('button', { name: 'Account of Ada Lovelace' }))
        await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
      },
    ],
    [
      'an answer with status 401',
      async (endAtServer) => {
        endAtServer()
        server.use(http.put('*/api/invitations/:id/response', () => new HttpResponse(null, { status: 401 })))
        await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
      },
    ],
  ])('shows the next organizer in the same tab the defaults after %s', async (_end, endSession) => {
    const { router, queryClient } = await openNarrowed()
    await openInvitation('Anna Becker')
    let signedOut = false
    server.use(http.get('*/api/session', () => (signedOut ? new HttpResponse(null, { status: 401 }) : HttpResponse.json({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }))))
    await endSession(() => {
      signedOut = true
    })
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    signedOut = false
    await queryClient.resetQueries({ queryKey: sessionQueryOptions().queryKey })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await overviewShows()
    expect(overviewState()).toEqual(untouched)
  })
})

describe('sign of a running request', () => {
  showSignsAtOnce()

  const waiting = { ...base, ...silent, status: 'pending' as const, changedBy: null, changedAt: null, linkActive: false, notified: false, notifiable: true, mail: null }
  const twoWaiting = overviewOf([
    { ...waiting, invitationId: 20, firstName: 'Clara', lastName: 'Schmidt' },
    { ...waiting, invitationId: 21, firstName: 'Jonas', lastName: 'Weber' },
  ])
  const ofProject: Gathering = { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }

  it('moves from the button in the dialog to the button that opened it until the overview has loaded', async () => {
    const answers = heldSend('notifications')
    organizerPage(ofProject, twoWaiting)
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    await userEvent.click(trigger)
    const dialog = await screen.findByRole('dialog')
    const notify = within(dialog).getByRole('button', { name: 'Notify' })
    await userEvent.click(notify)
    await waitFor(() => expect(spinningControls()).toEqual([notify]))
    expect(within(dialog).getByRole('status').textContent).toBe('Sending …')

    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    answers[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(spinningControls()).toEqual([trigger]))
    await userEvent.click(trigger)
    expect(screen.queryByRole('dialog')).toBeNull()

    await reload.asked()
    reload.answer(HttpResponse.json(overviewOf([base])))
    expect(await within(summary()).findByText('2 members of the line-up notified.')).toBeTruthy()
    expect(spinningControls()).toEqual([])
  })

  it('leaves the search usable while the overview is downloaded, and ends once the file is saved', async () => {
    const saved = recordSavedFiles()
    organizerPage()
    const download = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(download.handler)
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await waitFor(() => expect(spinningControls()).toEqual([link]))
    expect(link.querySelectorAll('svg')).toHaveLength(1)
    expect(document.activeElement).toBe(link)
    await userEvent.type(screen.getByRole('searchbox'), 'Anna')
    expect(names()).toEqual(['Anna Becker'])
    await download.asked()
    download.answer(csvFile())
    await waitFor(() => expect(spinningControls()).toEqual([]))
    expect(saved.names).toEqual([csvFileName])
  })

  it('names the link by its running text under reduced motion', async () => {
    reduceMotion()
    recordSavedFiles()
    organizerPage()
    const download = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(download.handler)
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    expect(await screen.findByRole('link', { name: 'Downloading …' })).toBe(link)
    expect(spinningControls()).toEqual([])
    await download.asked()
    download.answer(csvFile())
    expect(await screen.findByRole('link', { name: 'Download CSV' })).toBe(link)
  })

  it('stands on "Download CSV" at once after a return to a gathering whose download still runs', async () => {
    const saved = recordSavedFiles()
    const { goToOther, returnToFirst } = await pageWithOtherGatheringInHistory()
    const download = heldRequest('*/api/gatherings/5/overview.csv')
    server.use(download.handler)
    const link = await screen.findByRole('link', { name: 'Download CSV' })
    await userEvent.click(link)
    await waitFor(() => expect(spinningControls()).toEqual([link]))
    await goToOther()
    expect(spinningControls()).toEqual([])
    await returnToFirst()
    expect(spinningControls()).toEqual([await screen.findByRole('link', { name: 'Download CSV' })])
    await download.asked()
    download.answer(csvFile())
    await waitFor(() => expect(saved.names).toEqual([csvFileName]))
  })
})

describe('notice after a resend from the overview', () => {
  const failedRow: OverviewRow = { ...base, ...silent, invitationId: 5, firstName: 'Sophie', lastName: 'Graf', status: 'pending', changedBy: null, changedAt: null, remindable: true, mail: 'failed' }

  async function resendFrom(gathering: Gathering, mail: OverviewRow['mail']) {
    recordInvitationRequests(204)
    const { queryClient } = organizerPage(gathering, overviewOf([failedRow]))
    const row = await rowOf('Sophie Graf')
    server.use(getOverviewMockHandler(overviewOf([{ ...failedRow, mail }])))
    await confirmQuestion(...(gathering.cancelled ? cancellationTo : invitationTo)('Sophie Graf'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    return { row, queryClient }
  }

  it.each([
    ['a new link', weekend, 'New link resent to Sophie.'],
    ['the cancellation', { ...weekend, cancelled: true }, 'Cancellation resent to Sophie.'],
  ])('names %s and takes the focus of the button, which is gone', async (_, gathering, text) => {
    const { row } = await resendFrom(gathering, 'waiting')
    const notice = (await within(row).findByText(text)).closest('[data-slot="alert"]')
    expect(notice?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(within(row).queryByRole('button')).toBeNull()
  })

  it('takes the focus while the overview still loads again', async () => {
    recordInvitationRequests(204)
    organizerPage(weekend, overviewOf([failedRow]))
    const row = await rowOf('Sophie Graf')
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    await confirmQuestion(...invitationTo('Sophie Graf'))
    await reload.asked()
    const notice = (await within(row).findByText('New link resent to Sophie.')).closest('[data-slot="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    reload.answer(HttpResponse.json(overviewOf([{ ...failedRow, mail: 'waiting' }])))
  })

  it('stands in a status region that was there before the question', async () => {
    recordInvitationRequests(204)
    organizerPage(weekend, overviewOf([failedRow]))
    const row = await rowOf('Sophie Graf')
    const regions = within(row).getAllByRole('status')
    server.use(getOverviewMockHandler(overviewOf([{ ...failedRow, mail: 'waiting' }])))
    await confirmQuestion(...invitationTo('Sophie Graf'))
    const region = (await within(row).findByText('New link resent to Sophie.')).closest('[role="status"]')
    expect(regions).toContain(region)
    expect(region?.classList).not.toContain('empty:hidden')
  })

  it('stands in the row and takes the focus when the member answered meanwhile and the row changed its group', async () => {
    const sent = recordInvitationRequests(204)
    const { queryClient } = organizerPage(weekend, overviewOf([failedRow]))
    const question = await openQuestion('Send invitation to Sophie Graf')
    const declined: OverviewRow = { ...failedRow, status: 'declined' }
    server.use(getOverviewMockHandler(overviewOf([declined])))
    await act(() => queryClient.invalidateQueries())
    expect(await screen.findByRole('heading', { name: /Declined/, hidden: true })).toBeTruthy()
    server.use(getOverviewMockHandler(overviewOf([{ ...declined, mail: 'waiting' }])))
    await userEvent.click(within(question).getByRole('button', { name: 'Send invitation' }))
    const notice = (await within(await rowOf('Sophie Graf')).findByText('New link resent to Sophie.')).closest('[data-slot="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(sent).toEqual(['/api/invitations/5/resend'])
  })

  it('keeps the focus when the overview then moves the row to another group', async () => {
    recordInvitationRequests(204)
    organizerPage(weekend, overviewOf([failedRow]))
    await rowOf('Sophie Graf')
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    await confirmQuestion(...invitationTo('Sophie Graf'))
    await reload.asked()
    await waitFor(() => expect(document.activeElement?.textContent).toBe('New link resent to Sophie.'))
    reload.answer(HttpResponse.json(overviewOf([{ ...failedRow, status: 'declined', mail: 'waiting' }])))
    expect(await screen.findByRole('heading', { name: /Declined/ })).toBeTruthy()
    const notice = within(await rowOf('Sophie Graf')).getByText('New link resent to Sophie.').closest('[data-slot="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(notice))
  })

  it('goes when a filter hides the row and stays away when the row returns', async () => {
    const { row } = await resendFrom(weekend, 'waiting')
    await within(row).findByText('New link resent to Sophie.')
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.queryByRole('link', { name: 'Sophie Graf' })).toBeNull()
    await userEvent.clear(screen.getByRole('searchbox'))
    expect(within(await rowOf('Sophie Graf')).queryByText('New link resent to Sophie.')).toBeNull()
  })

  it('stays away when the new mail has failed too', async () => {
    const { row } = await resendFrom(weekend, 'failed')
    await waitFor(() => expect(document.activeElement).toBe(within(row).getByRole('button', { name: 'Send invitation to Sophie Graf' })))
    expect(within(row).getByText('mail failed')).toBeTruthy()
    expect(within(row).queryByText(/New link resent/)).toBeNull()
  })

  it('goes when a later load of the overview reports the new mail as failed', async () => {
    const { row, queryClient } = await resendFrom(weekend, 'waiting')
    await within(row).findByText('New link resent to Sophie.')
    server.use(getOverviewMockHandler(overviewOf([failedRow])))
    await act(() => queryClient.invalidateQueries())
    expect(await within(row).findByRole('button', { name: 'Send invitation to Sophie Graf' })).toBeTruthy()
    expect(within(row).getByText('mail failed')).toBeTruthy()
    expect(within(row).queryByText(/New link resent/)).toBeNull()
  })

  it('still names the new link once the gathering is cancelled', async () => {
    const { row, queryClient } = await resendFrom(weekend, 'waiting')
    await within(row).findByText('New link resent to Sophie.')
    server.use(getGetGatheringMockHandler({ ...weekend, cancelled: true }))
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel gathering' })).toBeNull())
    expect(within(row).getByText('New link resent to Sophie.')).toBeTruthy()
  })

  it('is German in the German catalog', () => {
    expect(deutsch('invitation-cancellation-resent', { name: 'Sophie' })).toBe('Absage erneut an Sophie gesendet.')
  })
})
