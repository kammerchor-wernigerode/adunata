// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { format, subMonths } from 'date-fns'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getCurrentSessionQueryKey, getGetGatheringCountsQueryKey, getGetGatheringCountsQueryOptions, getGetGatheringQueryKey, getListInvitationsQueryKey, getListProjectGatheringsQueryOptions, getOverviewQueryKey, getOverviewQueryOptions } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListLineUpAtMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getListOrganizersMockHandler,
  getOverviewMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringList, Invitation, LineUpMember, ListedProject, Member, Overview, OverviewRow } from '@/api/generated/model'
import { clearStoredChoices } from '@/participation/invite/storedChoices'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { failedText, failure, gone, refusal } from '@/testing/answers'
import { focusedHeading, pressWithFocusOnBody, recordAlerts, renderApp, violations } from '@/testing/app'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { refuseBrowserStorage, reloadInBrowser, renderInBrowser } from '@/testing/browserHistory'
import { heldRequest } from '@/testing/heldRequest'
import { recordHeadings } from '@/testing/headings'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, labelOf, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { stopClock as stopClockOfPage } from '@/testing/stoppedClock'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(join(import.meta.dirname, '../../../../../../../server/locales/de.ftl'), 'utf8'))

const member: Member = { id: 1, firstName: 'Miriam', lastName: 'Çelik', mail: 'm@example.org', language: 'en', active: true, sectionId: 1 }
const miriam = member
const hannah: Member = { ...member, id: 2, firstName: 'Hannah', lastName: 'Grünewald', mail: 'h@example.org' }
const ada: Member = { ...member, id: 3, firstName: 'Ada', lastName: 'Lovelace', mail: 'a@example.org', sectionId: null }
const clara: Member = { ...member, id: 4, firstName: 'Clara', lastName: 'Schumann', mail: 'c@example.org', active: false }
const members = [miriam, hannah, ada, clara]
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
const counts = (pending: number) => ({ accepted: 0, tentative: 0, declined: 0, pending, notified: pending })
const monthsAgo = (months: number) => format(subMonths(new Date(), months), 'yyyy-MM-dd')
const summer: Gathering = { ...weekend, id: 6, title: 'Summer concert', start: { date: '2027-07-03' }, end: { date: '2027-07-03' } }
const gatherings: GatheringList = {
  upcoming: [
    { gathering: weekend, counts: counts(1) },
    { gathering: summer, counts: counts(2) },
    { gathering: { ...weekend, id: 7, title: 'Empty rehearsal', start: { date: '2027-08-01' }, end: { date: '2027-08-01' } }, counts: counts(0) },
  ],
  past: [
    { gathering: { ...weekend, id: 8, title: 'Spring concert', start: { date: monthsAgo(2) }, end: { date: monthsAgo(2) }, ended: true }, counts: counts(3) },
    { gathering: { ...weekend, id: 9, title: 'Old concert', start: { date: monthsAgo(14) }, end: { date: monthsAgo(14) }, ended: true }, counts: counts(3) },
  ],
  projects: [],
}

function invitation(gatheringId: number, invitee: Member): Invitation {
  return { id: gatheringId * 100 + invitee.id, memberId: invitee.id, firstName: invitee.firstName, lastName: invitee.lastName, linkActive: true, notified: true, mail: 'sent' }
}

function project(id: number, name: string, activeLineUpCount: number, past = false): ListedProject {
  return { id, name, description: null, firstDay: null, lastDay: null, gatheringCount: 0, past, activeLineUpCount }
}

function inLineUp(person: Member): LineUpMember {
  return {
    memberId: person.id,
    firstName: person.firstName,
    lastName: person.lastName,
    sectionId: person.sectionId ?? null,
    active: person.active,
    counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 },
    lapsingAcceptances: 0,
    notifiable: false,
    remindable: false,
    linkActive: false,
  }
}

const noResponses: Overview = { rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }
const hannahRow: OverviewRow = {
  invitationId: 502,
  firstName: hannah.firstName,
  lastName: hannah.lastName,
  status: 'pending',
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: true,
  notifiable: false,
  mail: 'sent',
}

function rowOf(invitee: Member, invitationId = 500 + invitee.id): OverviewRow {
  return { ...hannahRow, invitationId, firstName: invitee.firstName, lastName: invitee.lastName }
}

type Setup = { invited?: Member[]; list?: Member[]; gathering?: Gathering; summerInvitees?: Member[]; projects?: ListedProject[]; lineUp?: Member[] }

function handlers({ invited = [], list = members, gathering = weekend, summerInvitees = [hannah, ada], projects = [], lineUp = [] }: Setup) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(miriam),
    getGetGatheringMockHandler(gathering),
    getListMembersMockHandler(list),
    getListSectionsMockHandler([
      { id: 2, name: 'Soprano' },
      { id: 1, name: 'Alto' },
    ]),
    getListGatheringsMockHandler(gatherings),
    getListProjectsMockHandler(projects),
    getListLineUpAtMockHandler([]),
    http.get('*/api/projects/:id/line-up', () => HttpResponse.json(lineUp.map(inLineUp))),
    getOverviewMockHandler(noResponses),
    http.get('*/api/gatherings/:id/invitations', ({ params }) =>
      HttpResponse.json(params.id === '6' ? summerInvitees.map((invitee) => invitation(6, invitee)) : invited.map((invitee) => invitation(5, invitee))),
    ),
  )
}

function openChoice(setup: Setup = {}, path = '/gatherings/5/invite') {
  handlers(setup)
  return renderApp(path)
}

function recordInvite(status = 201) {
  const sent: unknown[] = []
  server.use(
    http.post('*/api/gatherings/5/invitations', async ({ request }) => {
      const body = (await request.json()) as { memberIds: number[] }
      sent.push(body)
      return status === 201 ? HttpResponse.json({ count: body.memberIds.length }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return sent
}

const box = (name: RegExp) => screen.getByRole('checkbox', { name })
const headBox = () => screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Select all shown' })
const rowBoxes = () => screen.queryAllByRole('checkbox').filter((checkbox) => checkbox.closest('li'))
const stateOf = (checkbox: HTMLElement) => checkbox.getAttribute('aria-checked')
const statusLine = () => screen.getByText(/members selected|selected, /, { selector: 'p:not([role]) span' })

async function applyPreselection(option: RegExp) {
  await userEvent.click(await screen.findByRole('button', { name: /Apply a preselection/ }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

async function continueToCheck() {
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  return screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
}

function holdSession() {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get('*/api/session', async () => {
      await released
      return HttpResponse.json(miriam)
    }),
  )
  return release
}

async function sendToAda(view: 'All' | 'Selected' = 'All') {
  recordInvite()
  const { router } = openChoice()
  await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
  await userEvent.click(screen.getByRole('radio', { name: view }))
  await continueToCheck()
  handlers({ invited: [ada] })
  await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
  await screen.findByText('One member invited.')
  return router
}

async function goBackToEntryOfCheck(router: Awaited<ReturnType<typeof sendToAda>>) {
  router.history.back()
  await waitFor(() => expect(statusLine().textContent).toBe('0 of 3 active members selected'))
  expect(router.state.location.search).toEqual({ step: 'check' })
}

async function goBackToEntryOfChoice(router: Awaited<ReturnType<typeof sendToAda>>) {
  router.history.back()
  await waitFor(() => expect(router.state.location.state.checkFromChoice).toBeUndefined())
}

async function goForwardToEntryOfCheck(router: Awaited<ReturnType<typeof sendToAda>>) {
  router.history.forward()
  await waitFor(() => expect(router.state.location.state.checkFromChoice).toBe(true))
}

function stopClock() {
  vi.useFakeTimers({ toFake: ['Date'] })
  onTestFinished(() => void vi.useRealTimers())
}

describe('choice of members to invite', () => {
  it('keeps the step "Check" when a navigation to the same address fails to load the gathering again', async () => {
    const { router, queryClient } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    server.use(http.get('*/api/gatherings/5', () => new HttpResponse(null, { status: 500 })))
    await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(5), refetchType: 'none' })
    await act(() => router.navigate({ to: '.', search: true, state: true, replace: true }))
    expect(queryClient.getQueryState(getGetGatheringQueryKey(5))?.status).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(screen.queryByText('The page is not loading right now')).toBeNull()
  })

  it('keeps the breadcrumbs in the step "Check"', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    const choice = breadcrumbs()
    expect(choice.at(-1)).toEqual(['Invite members', null])
    await continueToCheck()
    expect(breadcrumbs()).toEqual(choice)
  })

  it('starts with every active member unticked and sends nothing', async () => {
    const sent = recordInvite()
    const { container } = openChoice()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    await waitFor(() => expect(statusLine().textContent).toBe('0 of 3 active members selected'))
    expect(screen.getByText(/^to Rehearsal weekend, /)).toBeTruthy()
    expect(screen.getByRole('radiogroup', { name: 'Show' })).toBeTruthy()
    expect(rowBoxes().map((element) => element.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false'])
    expect(screen.queryByText(/Clara/)).toBeNull()
    expect(screen.getAllByRole('listitem').slice(-3).map((row) => row.textContent)).toEqual(['Miriam ÇelikAlto', 'Hannah GrünewaldAlto', 'Ada Lovelace'])
    expect(screen.getByRole('searchbox', { name: 'Search members by name' }).getAttribute('placeholder')).toBe('Search name')
    expect(stateOf(headBox())).toBe('false')
    await waitFor(() => expect(document.title).toMatch(/^Invite members · /))
    expect(sent).toEqual([])
    expect(await violations(container)).toEqual([])
  })

  it('shows an invited member without check box', async () => {
    openChoice({ invited: [hannah] })
    const row = (await screen.findByText('Hannah Grünewald')).closest('li')!
    expect(row.textContent).toContain('invited')
    expect(within(row).queryByRole('checkbox')).toBeNull()
    expect(rowBoxes()).toHaveLength(2)
  })

  it('lists the preselections in order and filters them by the search', async () => {
    const { container } = openChoice()
    const trigger = await screen.findByRole('button', { name: /Apply a preselection/ })
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const group = screen.getByRole('group', { name: 'Invitees of a gathering' })
    expect(within(group).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Summer concert, July 3, 2027 (2)',
      expect.stringMatching(/^Spring concert, .* \(3\)$/),
    ])
    expect(screen.getByRole('option', { name: 'All active members (3)' })).toBeTruthy()
    const search = screen.getByRole('combobox', { name: 'Search preselections' })
    expect(search.getAttribute('placeholder')).toBe('Search project or gathering')
    expect(await violations(container)).toEqual([])
    await userEvent.type(search, 'summer')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Summer concert, July 3, 2027 (2)'])
    await userEvent.clear(search)
    await userEvent.type(search, 'xyz')
    expect(await screen.findByText('No preselection matches “xyz”.')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('adds the invitees of a gathering to the ticks and never ticks an invited member', async () => {
    openChoice({ invited: [ada] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Miriam Çelik/ }))
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('true'))
    expect(box(/Miriam Çelik/).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes()).toHaveLength(2)
    expect(statusLine().textContent).toBe('1 applied. 2 of 3 active members selected')
    const trigger = screen.getByRole('button', { name: /Apply a preselection/ })
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(labelOf(trigger)).toBe('Choose a preselection')
  })

  it('applies all active members with the keyboard and counts ticks set before', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(screen.getByRole('button', { name: /Apply a preselection/ }))
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    await waitFor(() => expect(rowBoxes().every((element) => element.getAttribute('aria-checked') === 'true')).toBe(true))
    expect(statusLine().textContent).toBe('3 applied, 1 of them were ticked already. 3 of 3 active members selected')
  })

  it('ticks only a member added after the first round', async () => {
    openChoice({ invited: [miriam, hannah] })
    await applyPreselection(/All active members/)
    await waitFor(() => expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true'))
    expect(rowBoxes()).toHaveLength(1)
  })

  it.each([
    ['with status 500', () => new HttpResponse(null, { status: 500 })],
    ['with an empty body', () => new HttpResponse(null, { status: 200 })],
    ['with a body that is no list', () => HttpResponse.json({ invitations: [] })],
  ])('keeps every tick and shows an error when the server answers a preselection %s', async (_, answer) => {
    openChoice()
    server.use(http.get('*/api/gatherings/6/invitations', answer))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await applyPreselection(/Summer concert/)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('false')
  })

  it('offers the line-ups of projects with active members first and finds one by the search', async () => {
    const projects = [project(1, 'Passion 2028', 31), project(2, 'Herbst', 0), project(3, 'Winter', 0), project(4, 'Sommer', 12, true)]
    const { container } = openChoice({ projects })
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    await userEvent.click(screen.getByRole('button', { name: /Apply a preselection/ }))
    const lineUps = screen.getByRole('group', { name: 'Line-up of a project' })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')[0]!.closest('[role="group"]')).toBe(lineUps)
    expect(lineUps.compareDocumentPosition(screen.getByRole('group', { name: 'Invitees of a gathering' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(lineUps).getAllByRole('option').map((option) => option.textContent)).toEqual(['Passion 2028 (31)', 'Sommer (12)'])
    expect(await violations(container)).toEqual([])
    await userEvent.type(screen.getByRole('combobox', { name: 'Search preselections' }), 'Passion')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Passion 2028 (31)'])
  })

  it('offers no line-up of a project while no project has an active member in it', async () => {
    openChoice({ projects: [project(2, 'Herbst', 0)] })
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    await userEvent.click(screen.getByRole('button', { name: /Apply a preselection/ }))
    expect(screen.queryByRole('group', { name: 'Line-up of a project' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Invitees of a gathering' })).toBeTruthy()
  })

  it('adds the active members of a line-up to the ticks and never ticks an invited member', async () => {
    openChoice({ invited: [ada], projects: [project(1, 'Passion 2028', 2)], lineUp: [hannah, ada, clara] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Miriam Çelik/ }))
    await applyPreselection(/Passion 2028/)
    await waitFor(() => expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('true'))
    expect(box(/Miriam Çelik/).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes()).toHaveLength(2)
    expect(screen.queryByText(/Clara/)).toBeNull()
    expect(statusLine().textContent).toBe('1 applied. 2 of 3 active members selected')
  })

  it('counts a member of the line-up who was ticked already', async () => {
    openChoice({ projects: [project(1, 'Passion 2028', 2)], lineUp: [hannah, ada] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Hannah Grünewald/ }))
    await applyPreselection(/Passion 2028/)
    await waitFor(() => expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true'))
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('true')
    expect(statusLine().textContent).toBe('2 applied, 1 of them were ticked already. 2 of 3 active members selected')
  })

  it('counts a tick set while the line-up of a project loads', async () => {
    openChoice({ projects: [project(1, 'Passion 2028', 2)] })
    const pending: (() => void)[] = []
    server.use(
      http.get('*/api/projects/1/line-up', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return HttpResponse.json([hannah, ada].map(inLineUp))
      }),
    )
    await applyPreselection(/Passion 2028/)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(box(/Hannah Grünewald/))
    for (const answer of pending) answer()
    await waitFor(() => expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('2 applied, 1 of them were ticked already. 2 of 3 active members selected')
  })

  it('keeps every tick and shows an error when the line-up of a project fails to load', async () => {
    openChoice({ projects: [project(1, 'Passion 2028', 2)] })
    server.use(http.get('*/api/projects/1/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await applyPreselection(/Passion 2028/)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('false')
  })

  it('keeps the choice when the projects fail to load and offers them after "Try again"', async () => {
    handlers({ projects: [project(1, 'Passion 2028', 2)] })
    server.use(http.get('*/api/projects', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { container } = renderApp('/gatherings/5/invite')
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    const missing = await screen.findByRole('group', { name: 'Line-up of a project' })
    expect(await violations(container)).toEqual([])
    await userEvent.click(within(missing).getByRole('button', { name: 'Try again' }))
    const shortcut = screen.getByRole('button', { name: /Apply a preselection/ })
    await waitFor(() => expect(missing.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(shortcut))
    await userEvent.click(shortcut)
    expect(await screen.findByRole('option', { name: /Passion 2028/ })).toBeTruthy()
  })

  it('names the search in the status line and resets it into the search field', async () => {
    openChoice()
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'han')
    expect(await screen.findByText('0 selected, 1 match “han”')).toBeTruthy()
    expect(rowBoxes()).toHaveLength(1)
    await userEvent.type(search, 'x')
    expect(screen.getByText('No member matches the search “hanx”.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search members by name' }))
    expect(rowBoxes()).toHaveLength(3)
  })

  it('shows the ticked members in the view Selected and keeps a row that loses its tick', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(rowBoxes()).toHaveLength(1)
    await userEvent.click(box(/Ada Lovelace/))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('false')
    expect(screen.queryByText('Nobody is selected yet.')).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'All' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(rowBoxes()).toHaveLength(0)
  })

  it('shows the checkbox in the head empty, mixed and ticked as the members are ticked one by one', async () => {
    openChoice()
    const states = [stateOf(await screen.findByRole('checkbox', { name: 'Select all shown' }))]
    for (const name of [/Miriam Çelik/, /Hannah Grünewald/, /Ada Lovelace/]) {
      await userEvent.click(box(name))
      states.push(stateOf(headBox()))
    }
    expect(states).toEqual(['false', 'mixed', 'mixed', 'true'])
    expect(formatMessage([german], 'invite-all-shown')).toBe('Alle angezeigten auswählen')
  })

  it('ticks every member from the mixed state, clears them on the next press and keeps the focus', async () => {
    const { container } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    expect(stateOf(headBox())).toBe('mixed')
    expect(await violations(container)).toEqual([])
    await userEvent.click(headBox())
    expect(rowBoxes().map(stateOf)).toEqual(['true', 'true', 'true'])
    expect(statusLine().textContent).toBe('3 of 3 active members selected')
    expect(document.activeElement).toBe(headBox())
    await userEvent.click(headBox())
    expect(rowBoxes().map(stateOf)).toEqual(['false', 'false', 'false'])
    expect(statusLine().textContent).toBe('0 of 3 active members selected')
    expect(document.activeElement).toBe(headBox())
  })

  it('takes the state of the checkbox in the head from the members that the search shows', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'ada')
    expect(stateOf(headBox())).toBe('true')
    await userEvent.clear(search)
    await userEvent.type(search, 'hannah')
    expect(stateOf(headBox())).toBe('false')
  })

  it('leaves the tick of a member that the search hides when the checkbox in the head ticks and clears', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'hannah')
    await userEvent.click(headBox())
    expect(stateOf(box(/Hannah Grünewald/))).toBe('true')
    expect(statusLine().textContent).toBe('2 selected, 1 match “hannah”')
    await userEvent.click(headBox())
    await userEvent.clear(search)
    expect(stateOf(box(/Ada Lovelace/))).toBe('true')
    expect(stateOf(box(/Hannah Grünewald/))).toBe('false')
    expect(stateOf(box(/Miriam Çelik/))).toBe('false')
  })

  it('drops the tick of a member invited meanwhile when the checkbox in the head clears, so that it does not come back', async () => {
    const { queryClient } = openChoice()
    const load = async (invited: Member[]) => {
      handlers({ invited })
      await act(() => queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(5) }))
    }
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    await load([hannah])
    await waitFor(() => expect(rowBoxes()).toHaveLength(2))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'miriam')
    await userEvent.click(headBox())
    await userEvent.click(headBox())
    await load([])
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search members by name' }))
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    expect(stateOf(box(/Hannah Grünewald/))).toBe('false')
    expect(stateOf(box(/Ada Lovelace/))).toBe('true')
  })

  it('keeps the rows of the view "Selected" when the checkbox in the head clears them and ticks them again', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    await userEvent.click(headBox())
    expect(rowBoxes().map(stateOf)).toEqual(['false', 'false'])
    expect(stateOf(headBox())).toBe('false')
    await userEvent.click(headBox())
    expect(rowBoxes().map(stateOf)).toEqual(['true', 'true'])
  })

  it('leaves a member without a check box out of the state of the checkbox in the head', async () => {
    openChoice({ invited: [hannah] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Miriam Çelik/))
    expect(stateOf(headBox())).toBe('true')
  })

  it('disables the empty checkbox in the head while every shown member is invited', async () => {
    openChoice({ invited: [miriam, hannah, ada] })
    await screen.findByText('Ada Lovelace')
    expect(headBox().disabled).toBe(true)
    expect(stateOf(headBox())).toBe('false')
  })

  it.each([
    ['no member is active', [clara], async () => {}, 'No active members yet.'],
    ['nobody is selected', members, () => userEvent.click(screen.getByRole('radio', { name: 'Selected' })), 'Nobody is selected yet.'],
    ['the search matches nobody', members, () => userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'xyz'), 'No member matches the search “xyz”.'],
  ])('shows no checkbox in the head while %s', async (_, list, empty, text) => {
    openChoice({ list })
    await screen.findByRole('searchbox', { name: 'Search members by name' })
    await empty()
    expect(screen.getByText(text)).toBeTruthy()
    expect(screen.queryAllByRole('checkbox')).toEqual([])
  })

  it('takes back the alert and the sentence about a preselection when the checkbox in the head is pressed', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Choose at least one member.')).toBeTruthy()
    await userEvent.click(headBox())
    expect(screen.queryByText('Choose at least one member.')).toBeNull()
    await userEvent.click(headBox())
    expect(screen.queryByText('Choose at least one member.')).toBeNull()
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(statusLine().textContent).toBe('2 applied. 2 of 3 active members selected'))
    await userEvent.click(headBox())
    expect(statusLine().textContent).toBe('3 of 3 active members selected')
  })

  it('writes one press on the checkbox in the head to the history once while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    renderInBrowser('/gatherings/5/invite')
    const head = await screen.findByRole('checkbox', { name: 'Select all shown' })
    const write = vi.spyOn(History.prototype, 'replaceState')
    onTestFinished(() => write.mockRestore())
    fireEvent.click(head)
    expect(write).toHaveBeenCalledTimes(1)
    expect(window.history.state).toMatchObject({ invite: { ticked: ['1', '2', '3'] } })
  })

  it('speaks the status line in its region once the ticks pause', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    const region = screen.getAllByRole('status').find((element) => element.textContent.includes('selected'))!
    expect(region.textContent).toBe('0 of 3 active members selected')
    await waitFor(() => expect(region.textContent).toBe('1 of 3 active members selected'))
  })

  it('stays on the choice and asks for a member when continuing without a tick', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    const alert = await screen.findByText('Choose at least one member.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    await userEvent.click(box(/Ada Lovelace/))
    expect(screen.queryByText('Choose at least one member.')).toBeNull()
  })

  it('names the chosen members per section in the check and focuses its heading', async () => {
    const { container } = openChoice({ list: [...members, { ...ada, id: 5, firstName: 'Zoe' }] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Miriam Çelik/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    const heading = await continueToCheck()
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(screen.getByText('2 members receive an invitation to Rehearsal weekend.')).toBeTruthy()
    expect(screen.getByText('Alto: Miriam Çelik, Hannah Grünewald')).toBeTruthy()
    expect(screen.getByText('A sent mail cannot be called back.')).toBeTruthy()
    expect(screen.queryByText('These are all active members who are not invited yet.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Send 2 invitations' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('checks one member and says when the choice covers everyone not invited yet', async () => {
    openChoice({ invited: [miriam, hannah] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    expect(screen.getByText('One member receives an invitation to Rehearsal weekend.')).toBeTruthy()
    expect(screen.getByText('These are all active members who are not invited yet.').className).toContain('font-semibold')
    expect(screen.getByText('No section: Ada Lovelace')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send invitation' })).toBeTruthy()
  })

  it('checks 60 members with long names', async () => {
    const many = Array.from({ length: 60 }, (_, index) => ({
      ...member,
      id: 100 + index,
      firstName: 'Maximiliane-Friederike',
      lastName: `Hohenzollern-Sigmaringen ${String(index).padStart(2, '0')}`,
    }))
    const { container } = openChoice({ list: many })
    await waitFor(() => expect(rowBoxes()).toHaveLength(60))
    await applyPreselection(/All active members \(60\)/)
    await waitFor(() => expect(statusLine().textContent).toBe('60 applied. 60 of 60 active members selected'))
    await continueToCheck()
    expect(screen.getByText('60 members receive an invitation to Rehearsal weekend.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send 60 invitations' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('invites everyone through the preselection of all active members', async () => {
    const sent = recordInvite()
    openChoice()
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    await applyPreselection(/All active members/)
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 3 invitations' }))
    await waitFor(() => expect(sent).toEqual([{ memberIds: [1, 2, 3] }]))
  })

  it('sends the chosen members and opens the overview with a focused success alert', async () => {
    const sent = recordInvite()
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Miriam Çelik/ }))
    await userEvent.click(box(/Ada Lovelace/))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    const alert = await screen.findByText('2 members invited.')
    expect(sent).toEqual([{ memberIds: [1, 3] }])
    expect(router.state.location.pathname).toBe('/gatherings/5')
    await waitFor(() => expect(document.activeElement).toBe(alert.closest('[data-slot="alert"]')))
  })

  it.each([
    ['first', 3, 'Invite members', [/Ada Lovelace/], 'One member invited.', 'Invite more members'],
    ['last', 2, 'Invite more members', [/Ada Lovelace/, /Miriam Çelik/], '2 members invited.', undefined],
  ])('counts the %s invited members on the page of the gathering while its overview still loads again', async (_, leftToInvite, link, chosen, notice, linkAfterwards) => {
    recordInvite()
    openChoice(leftToInvite === 3 ? {} : { invited: [hannah] }, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, rows: leftToInvite === 3 ? [] : [hannahRow], leftToInvite }))
    await userEvent.click(await screen.findByRole('link', { name: link }))
    for (const name of chosen) await userEvent.click(await screen.findByRole('checkbox', { name }))
    await continueToCheck()
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(overview.handler)
    await userEvent.click(screen.getByRole('button', { name: /^Send/ }))
    await screen.findByText(notice)
    await overview.asked()
    expect(screen.queryByRole('heading', { name: 'Nobody invited yet' })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Invite/ })?.textContent).toBe(linkAfterwards)
    expect(screen.queryByText('Every active member is invited.') === null).toBe(linkAfterwards !== undefined)
    overview.answer(HttpResponse.json({ ...noResponses, leftToInvite: leftToInvite - chosen.length }))
  })

  it.each([
    ['is out of date', '/gatherings/5'],
    ['has never loaded', '/gatherings/5/invite'],
  ])('counts the invited members once when the overview %s and loads after the server saved them', async (_, path) => {
    const { router, queryClient } = openChoice({}, path)
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    if (path === '/gatherings/5') await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    for (const name of [/Ada Lovelace/, /Miriam Çelik/]) await userEvent.click(await screen.findByRole('checkbox', { name }))
    await continueToCheck()
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(5), refetchType: 'none' })
    const send = heldRequest('*/api/gatherings/5/invitations', 'post')
    server.use(send.handler, getOverviewMockHandler({ ...noResponses, rows: [rowOf(ada), rowOf(miriam)], leftToInvite: 1 }))
    await userEvent.click(screen.getByRole('button', { name: /^Send/ }))
    await send.asked()
    await userEvent.hover(screen.getByRole('link', { name: 'Rehearsal weekend' }))
    await waitFor(() => expect(queryClient.getQueryData(getOverviewQueryKey(5))).toMatchObject({ data: { leftToInvite: 1 } }))
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    send.answer(HttpResponse.json({ count: 2 }, { status: 201 }))
    await screen.findByText('2 members invited.')
    await reload.asked()
    expect(router.state.location.pathname).toBe('/gatherings/5')
    expect(screen.getByRole('link', { name: 'Invite more members' })).toBeTruthy()
    expect(screen.queryByText('Every active member is invited.')).toBeNull()
    reload.answer(HttpResponse.json({ ...noResponses, rows: [rowOf(ada), rowOf(miriam)], leftToInvite: 1 }))
  })

  it.each([
    ['before', true],
    ['after', false],
  ])('counts the invited members when an overview read during the send answers %s its end', async (_, answersBefore) => {
    const { router, queryClient } = openChoice({ invited: [hannah] }, '/gatherings/5')
    const beforeSend = { ...noResponses, rows: [hannahRow], leftToInvite: 2 }
    server.use(getOverviewMockHandler(beforeSend))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite more members' }))
    for (const name of [/Ada Lovelace/, /Miriam Çelik/]) await userEvent.click(await screen.findByRole('checkbox', { name }))
    await continueToCheck()
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(5), refetchType: 'none' })
    const overviewIsFresh = () => waitFor(() => expect(queryClient.getQueryState(getOverviewQueryKey(5))?.isInvalidated).toBe(false))
    const send = heldRequest('*/api/gatherings/5/invitations', 'post')
    const [ahead, reload] = [heldRequest('*/api/gatherings/5/overview'), heldRequest('*/api/gatherings/5/overview')]
    server.use(send.handler, ahead.handler)
    await userEvent.click(screen.getByRole('button', { name: /^Send/ }))
    await send.asked()
    await userEvent.hover(screen.getByRole('link', { name: 'Rehearsal weekend' }))
    await ahead.asked()
    server.use(reload.handler)
    if (answersBefore) {
      ahead.answer(HttpResponse.json(beforeSend))
      await overviewIsFresh()
    }
    send.answer(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    if (!answersBefore) ahead.answer(HttpResponse.json(beforeSend))
    await screen.findByText('2 members invited.')
    await reload.asked()
    expect(screen.queryByRole('link', { name: /^Invite/ })).toBeNull()
    expect(screen.getByText('Every active member is invited.')).toBeTruthy()
    reload.answer(HttpResponse.json({ ...beforeSend, leftToInvite: 0 }))
  })

  const invitedNamesake: Member = { ...ada, id: 9 }

  it.each([
    ['counts a member whom the choice did not offer as left to invite', hannah, 3, 'Invite more members'],
    ['counts an invited member whose namesake was invited before', invitedNamesake, 2, undefined],
  ])('%s while the overview still loads again', async (_, invitedBefore, leftToInvite, linkAfterwards) => {
    recordInvite()
    openChoice({ invited: [invitedBefore], list: [miriam, ada, invitedBefore] }, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, rows: [rowOf(invitedBefore)], leftToInvite }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite more members' }))
    await waitFor(() => expect(rowBoxes().filter((checkbox) => !checkbox.hasAttribute('disabled'))).toHaveLength(2))
    await userEvent.click(headBox())
    await continueToCheck()
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.')
    await reload.asked()
    expect(screen.queryByRole('link', { name: /^Invite/ })?.textContent).toBe(linkAfterwards)
    reload.answer(HttpResponse.json({ ...noResponses, rows: [rowOf(invitedBefore), rowOf(ada), rowOf(miriam)], leftToInvite: leftToInvite - 2 }))
  })

  it('opens the page of the gathering with the rows of the invited members', async () => {
    recordInvite()
    openChoice({}, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(overview.handler)
    stopClockOfPage()
    await userEvent.click(screen.getByRole('button', { name: /^Send/ }))
    await overview.asked()
    expect(screen.queryByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeNull()
    server.use(getOverviewMockHandler({ ...noResponses, rows: [rowOf(ada)], leftToInvite: 2 }))
    overview.answer(HttpResponse.json({ ...noResponses, rows: [rowOf(ada)], leftToInvite: 2 }))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    expect(screen.getAllByText(/Lovelace/).length).toBeGreaterThan(0)
  })

  const secondAda: Member = { ...ada, id: 9 }

  it.each([
    ['offers to invite a member added after the overview was read', [miriam, ada, hannah], [], 2, 'Invite more members'],
    ['counts both namesakes when somebody else invited one of them', [ada, secondAda], [rowOf(ada)], 1, undefined],
  ])('%s while the overview still loads again', async (_, list, rows, leftToInvite, linkAfterwards) => {
    recordInvite()
    const { queryClient } = openChoice({ list }, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 2 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await waitFor(() => expect(rowBoxes()).toHaveLength(list.length))
    for (const checkbox of rowBoxes().slice(0, 2)) await userEvent.click(checkbox)
    await continueToCheck()
    server.use(getOverviewMockHandler({ ...noResponses, rows, leftToInvite }))
    await queryClient.query({ ...getOverviewQueryOptions(5), staleTime: 0 })
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.')
    await reload.asked()
    expect(screen.queryByRole('link', { name: /^Invite/ })?.textContent).toBe(linkAfterwards)
    reload.answer(HttpResponse.json({ ...noResponses, rows, leftToInvite: 0 }))
  })

  it('counts a namesake invited by a second send while the invitations and the overview still load again', async () => {
    recordInvite()
    openChoice({ list: [ada, secondAda] }, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 2 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await waitFor(() => expect(rowBoxes()).toHaveLength(2))
    await userEvent.click(rowBoxes()[0]!)
    await continueToCheck()
    const invitations = heldRequest('*/api/gatherings/5/invitations')
    server.use(invitations.handler, getOverviewMockHandler({ ...noResponses, rows: [rowOf(ada)], leftToInvite: 1 }))
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite more members' }))
    await invitations.asked()
    await waitFor(() => expect(rowBoxes().filter((checkbox) => !checkbox.hasAttribute('disabled'))).toHaveLength(1))
    await userEvent.click(headBox())
    await continueToCheck()
    const reload = heldRequest('*/api/gatherings/5/overview')
    server.use(reload.handler)
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    await reload.asked()
    expect(screen.getByText('Every active member is invited.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Invite/ })).toBeNull()
    reload.answer(HttpResponse.json({ ...noResponses, rows: [rowOf(ada), rowOf(secondAda)], leftToInvite: 0 }))
    invitations.answer(HttpResponse.json([invitation(5, ada), invitation(5, secondAda)]))
  })

  it('says nothing about who is invited after a send that invited nobody until the overview loads', async () => {
    openChoice({}, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(overview.handler, http.post('*/api/gatherings/5/invitations', () => HttpResponse.json({ count: 0 }, { status: 201 })))
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('Nobody new to invite.')
    await overview.asked()
    expect(screen.getByRole('heading', { name: 'Invitations' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Invite/ })).toBeNull()
    expect(screen.queryByText('Every active member is invited.')).toBeNull()
    overview.answer(HttpResponse.json({ ...noResponses, leftToInvite: 2 }))
    expect(await screen.findByRole('heading', { name: 'Nobody invited yet' })).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Invite members' })).toBeTruthy()
  })

  it('still counts the first invited members when the page of the gathering opens again and its overview fails to load', async () => {
    recordInvite()
    const { router } = openChoice({}, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    await userEvent.click(headBox())
    await continueToCheck()
    server.use(http.get('*/api/gatherings/5/overview', failure))
    await userEvent.click(screen.getByRole('button', { name: 'Send 3 invitations' }))
    await screen.findByText('3 members invited.')
    await act(() => router.navigate({ to: '/gatherings' }))
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    expect(await screen.findByText('Every active member is invited.')).toBeTruthy()
    expect(screen.queryByText('3 members invited.')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Invitations' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Nobody invited yet' })).toBeNull()
  })

  it('requests the overview once and the invitations not at all after a send', async () => {
    recordInvite()
    openChoice({}, '/gatherings/5')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    await userEvent.click(await screen.findByRole('link', { name: 'Invite members' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    const [overview, invitations, refreshed] = [heldRequest('*/api/gatherings/5/overview'), heldRequest('*/api/gatherings/5/invitations'), heldRequest('*/api/projects')]
    server.use(overview.handler, invitations.handler, refreshed.handler)
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    await refreshed.asked()
    expect(overview.count()).toBe(1)
    expect(invitations.count()).toBe(0)
    overview.answer(HttpResponse.json({ ...noResponses, rows: [rowOf(ada)], leftToInvite: 2 }))
    refreshed.answer(HttpResponse.json([]))
  })

  it('requests the lists of the choice while the gathering has no answer yet', async () => {
    handlers({})
    const gathering = heldRequest('*/api/gatherings/5')
    const lists = ['*/api/members', '*/api/sections', '*/api/gatherings/5/invitations'].map((path) => heldRequest(path))
    server.use(gathering.handler, ...lists.map((list) => list.handler))
    renderApp('/gatherings/5/invite')
    await gathering.asked()
    for (const list of lists) await list.asked()
    gathering.answer(HttpResponse.json(weekend))
    for (const list of lists) list.answer(HttpResponse.json([]))
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
  })

  it('shows the choice together with its title once the lists have answered', async () => {
    handlers({})
    const lists = heldRequest('*/api/gatherings/5/invitations')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }), lists.handler)
    const { router } = renderApp('/gatherings/5')
    const link = await screen.findByRole('link', { name: 'Invite members' })
    const clock = stopClockOfPage()
    await userEvent.click(link)
    await lists.asked()
    await clock.pass(3000)
    expect(screen.queryByRole('heading', { level: 1, name: 'Invite members' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
    lists.answer(HttpResponse.json([]))
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    expect(rowBoxes()).toHaveLength(3)
    expect(router.state.location.pathname).toBe('/gatherings/5/invite')
  })

  it('shows the choice together with its title when a list answers after the gathering went out of date', async () => {
    handlers({})
    const invitations = heldRequest('*/api/gatherings/5/invitations')
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }), invitations.handler)
    renderApp('/gatherings/5')
    const link = await screen.findByRole('link', { name: 'Invite members' })
    const clock = stopClockOfPage()
    await userEvent.click(link)
    await invitations.asked()
    await clock.pass(11_000)
    const gathering = heldRequest('*/api/gatherings/5')
    server.use(gathering.handler)
    invitations.answer(HttpResponse.json([]))
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    expect(rowBoxes()).toHaveLength(3)
    expect(gathering.count()).toBe(0)
  })

  it('shows the choice at once from lists the client holds while they load again', async () => {
    const { router, queryClient } = openChoice()
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    server.use(getOverviewMockHandler({ ...noResponses, leftToInvite: 3 }))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    const link = await screen.findByRole('link', { name: 'Invite members' })
    await queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(5), refetchType: 'none' })
    const invitations = heldRequest('*/api/gatherings/5/invitations')
    server.use(invitations.handler)
    await userEvent.click(link)
    await invitations.asked()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    expect(rowBoxes()).toHaveLength(3)
    invitations.answer(HttpResponse.json([]))
  })

  it('refetches the gathering and the gatherings of its projects after sending', async () => {
    recordInvite()
    const fetched: string[] = []
    server.use(
      http.get('*/api/projects/7/gatherings', () => {
        fetched.push('project')
        return HttpResponse.json({ upcoming: [], pastAndCancelled: [] })
      }),
    )
    const { queryClient } = openChoice()
    await queryClient.prefetchQuery(getListProjectGatheringsQueryOptions(7))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(0)))
    await queryClient.prefetchQuery(getGetGatheringCountsQueryOptions(5))
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(1)))
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    await waitFor(() => expect(fetched).toEqual(['project', 'project']))
    await waitFor(() => expect(queryClient.getQueryData(getGetGatheringCountsQueryKey(5))).toMatchObject({ data: { pending: 1 } }))
  })

  it.each([
    ['a cancelled gathering', () => refusal('gathering', 'cancelled'), 'This gathering was cancelled in the meantime.'],
    ['a gathering that joined a project', () => refusal('gathering', 'inProject'), 'This gathering belongs to a project now. Invite members through the project.'],
    ['a deleted gathering', gone, 'This gathering no longer exists.'],
    ['an error with its identifier', failure, failedText],
  ])('keeps the check with every tick and names %s', async (_, answer, text) => {
    openChoice()
    server.use(http.post('*/api/gatherings/5/invitations', answer))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect((await screen.findByText(text)).closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(screen.getByText(/Ada Lovelace/)).toBeTruthy()
  })

  it('keeps the check with every tick when the server sends no usable answer', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    const alert = await screen.findByText('The invitations were not sent. Try again.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(screen.getByText('No section: Ada Lovelace')).toBeTruthy()
  })

  it('drops the alert about a failed send once the ticks change, even when the same ticks come back', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('The invitations were not sent. Try again.')
    await userEvent.click(screen.getByRole('button', { name: 'Back to the choice' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Ada Lovelace/))
    await continueToCheck()
    expect(screen.queryByText('The invitations were not sent. Try again.')).toBeNull()
  })

  it('keeps the check with its members after a send until the overview shows, also when the invitations load again', async () => {
    recordInvite()
    const { router, queryClient } = openChoice({ list: [hannah, ada] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    handlers({ list: [hannah, ada], invited: [ada] })
    const release = holdSession()
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    const headings = recordHeadings()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await act(() => queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(5) }))
    expect(screen.getByText('No section: Ada Lovelace')).toBeTruthy()
    expect(screen.queryByText('These are all active members who are not invited yet.')).toBeNull()
    expect(isLocked(screen.getByRole('button', { name: 'Send invitation' }))).toBe(true)
    release()
    await screen.findByText('One member invited.')
    expect(headings).toEqual(['Check the invitation', 'Rehearsal weekend'])
  })

  it('keeps the choice hidden instead of showing the check of invited members when the entry of a sent check is left', async () => {
    const router = await sendToAda()
    await goBackToEntryOfCheck(router)
    const release = holdSession()
    await router.options.context.queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    const headings = recordHeadings()
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Send invitation' })).toBeNull()
    release()
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    expect(headings).toEqual(['Invite members', 'Rehearsal weekend'])
  })

  it('offers no second send to the members just invited while the invitations still load again', async () => {
    const sent = recordInvite()
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    let release!: () => void
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/gatherings/5/invitations', async () => {
        await released
        return HttpResponse.json([invitation(5, ada)])
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    act(() => router.history.back())
    await screen.findAllByText(/Ada Lovelace/)
    expect(screen.queryByRole('button', { name: 'Send invitation' })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /Ada Lovelace/ })).toBeNull()
    expect(sent).toHaveLength(1)
    release()
  })

  it('returns the focus to "Send invitation" after a failed send', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send invitation' })
    await pressWithFocusOnBody(send)
    expect(await screen.findByText('The invitations were not sent. Try again.')).toBeTruthy()
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
  })

  it('returns to the choice with every tick on the Back key and focuses its heading', async () => {
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Miriam Çelik/ }))
    await userEvent.click(box(/Ada Lovelace/))
    await continueToCheck()
    router.history.back()
    const heading = await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(box(/Miriam Çelik/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
  })

  it('returns to the choice with every tick and focuses Continue', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the choice' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continue' })))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the step and its members on a reload', async () => {
    handlers({})
    const history = createMemoryHistory({ initialEntries: ['/gatherings/5/invite'] })
    renderApp(history)
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    cleanup()
    renderApp(history)
    expect(await screen.findByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(await screen.findByText('No section: Ada Lovelace')).toBeTruthy()
  })

  it('shows the choice when the check opens without a tick and stays on it after a tick', async () => {
    const { router } = openChoice({}, '/gatherings/5/invite?step=check')
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    expect(router.state.location.search).toEqual({})
  })

  it('replaces the address of the check once for two ticks and keeps both', async () => {
    const { router } = openChoice({}, '/gatherings/5/invite?step=check')
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    const push = vi.spyOn(router.history, 'push')
    const replace = vi.spyOn(router.history, 'replace')
    act(() => {
      box(/Ada Lovelace/).click()
      box(/Miriam Çelik/).click()
    })
    await waitFor(() => expect(statusLine().textContent).toBe('2 of 3 active members selected'))
    expect(router.state.location.search).toEqual({})
    expect(replace).toHaveBeenCalledTimes(1)
    expect(push).not.toHaveBeenCalled()
  })

  it('writes no change of the choice to the history', async () => {
    const { router } = openChoice()
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    const push = vi.spyOn(router.history, 'push')
    const replace = vi.spyOn(router.history, 'replace')
    act(() => {
      box(/Ada Lovelace/).click()
      box(/Miriam Çelik/).click()
    })
    await userEvent.type(search, 'han')
    expect(statusLine().textContent).toBe('2 selected, 1 match “han”')
    await userEvent.clear(search)
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(rowBoxes()).toHaveLength(2)
    await userEvent.click(screen.getByRole('radio', { name: 'All' }))
    await applyPreselection(/All active members/)
    expect(statusLine().textContent).toBe('3 applied, 2 of them were ticked already. 3 of 3 active members selected')
    expect(push).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('keeps ticks, search and view of the choice on a reload', async () => {
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'han')
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    cleanup()
    renderApp(router.history)
    await waitFor(() => expect(statusLine().textContent).toBe('2 selected, 1 match “han”'))
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search members by name' }).value).toBe('han')
    expect(screen.getByRole('radio', { name: 'Selected' }).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes().map((element) => element.getAttribute('aria-checked'))).toEqual(['true'])
  })

  it('starts a new invitation empty and keeps the tick of the first one', async () => {
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invite', params: { gatheringId: '5' } }))
    await waitFor(() => expect(statusLine().textContent).toBe('0 of 3 active members selected'))
    router.history.go(-2)
    await waitFor(() => expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true'))
  })

  it('lists the ticked members of the entry that the history shows again in the view "Selected"', async () => {
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invite', params: { gatheringId: '5' } }))
    await waitFor(() => expect(statusLine().textContent).toBe('0 of 3 active members selected'))
    router.history.go(-2)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 3 active members selected'))
    expect(rowBoxes().map((element) => element.getAttribute('aria-checked'))).toEqual(['true'])
    expect(screen.queryByText('Nobody is selected yet.')).toBeNull()
  })

  it('lists no invited member in the view "Selected" when going back after a send', async () => {
    const router = await sendToAda('Selected')
    router.history.go(-2)
    expect(await screen.findByText('Nobody is selected yet.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Selected' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByText('Ada Lovelace')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset search and filters' })).toBeNull()
    expect(statusLine().textContent).toBe('0 of 3 active members selected')
  })

  it('lists only the ticked member in the view "Selected" who was not invited meanwhile', async () => {
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    cleanup()
    handlers({ invited: [hannah] })
    renderApp(router.history)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 3 active members selected'))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByText('Hannah Grünewald')).toBeNull()
  })

  it('drops the sentence about an applied preselection when the history moves to another choice', async () => {
    const router = await sendToAda()
    await goBackToEntryOfCheck(router)
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(statusLine().textContent).toBe('1 applied. 1 of 3 active members selected'))
    await goBackToEntryOfChoice(router)
    expect(statusLine().textContent).toBe('0 of 3 active members selected')
  })

  it('drops the alert about a missing tick when the history moves to another choice', async () => {
    const router = await sendToAda()
    await goBackToEntryOfCheck(router)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Choose at least one member.')).toBeTruthy()
    await goBackToEntryOfChoice(router)
    expect(screen.queryByText('Choose at least one member.')).toBeNull()
  })

  it('drops the alert about a failed preselection when the history moves to another choice', async () => {
    const router = await sendToAda()
    await goBackToEntryOfCheck(router)
    server.use(http.get('*/api/gatherings/6/invitations', () => new HttpResponse(null, { status: 500 })))
    await applyPreselection(/Summer concert/)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await goBackToEntryOfChoice(router)
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it.each([
    { moves: 'to another choice', forward: false },
    { moves: 'to another choice and back again', forward: true },
  ])('drops a preselection that loads after the history moved $moves', async ({ forward }) => {
    const router = await sendToAda()
    await goBackToEntryOfCheck(router)
    const pending: (() => void)[] = []
    server.use(
      http.get(
        '*/api/gatherings/6/invitations',
        async () => {
          await new Promise<void>((resolve) => pending.push(resolve))
          return HttpResponse.json([invitation(6, hannah)])
        },
        { once: true },
      ),
    )
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(pending).toHaveLength(1))
    await goBackToEntryOfChoice(router)
    if (forward) await goForwardToEntryOfCheck(router)
    expect(isLocked(preselectionTrigger())).toBe(false)
    const read = vi.spyOn(Response.prototype, 'text')
    onTestFinished(() => read.mockRestore())
    await act(async () => {
      for (const answer of pending) answer()
      await vi.waitFor(() => {
        const held = read.mock.contexts.findIndex((response) => (response as Response).url.endsWith('/api/gatherings/6/invitations'))
        expect(read.mock.settledResults[held]?.type).toBe('fulfilled')
      })
    })
    expect(statusLine().textContent).toBe('0 of 3 active members selected')
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('false')
  })

  it('keeps the notice and the focus when a preselection turns the address of the check into that of the choice', async () => {
    const { router } = openChoice({}, '/gatherings/5/invite?step=check')
    await waitFor(() => expect(rowBoxes()).toHaveLength(3))
    const trigger = screen.getByRole('button', { name: /Apply a preselection/ })
    await applyPreselection(/All active members \(3\)/)
    await waitFor(() => expect(router.state.location.search).toEqual({}))
    expect(statusLine().textContent).toBe('3 applied. 3 of 3 active members selected')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('keeps ticks, search and view on a reload while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    const rendered = renderInBrowser('/gatherings/5/invite')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'han')
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    reloadInBrowser(rendered)
    await waitFor(() => expect(statusLine().textContent).toBe('2 selected, 1 match “han”'))
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search members by name' }).value).toBe('han')
    expect(screen.getByRole('radio', { name: 'Selected' }).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes().map((element) => element.getAttribute('aria-checked'))).toEqual(['true'])
  })

  it('keeps a removed tick on a reload while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    const rendered = renderInBrowser('/gatherings/5/invite')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    const reloaded = reloadInBrowser(rendered)
    await waitFor(() => expect(statusLine().textContent).toBe('2 of 3 active members selected'))
    await userEvent.click(box(/Ada Lovelace/))
    reloadInBrowser(reloaded)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 3 active members selected'))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('false')
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('true')
  })

  it('updates the current entry of the history and adds none while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    const { router } = renderInBrowser('/gatherings/5')
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invite', params: { gatheringId: '5' } }))
    const entries = window.history.length
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(box(/Hannah Grünewald/))
    expect(statusLine().textContent).toBe('2 of 3 active members selected')
    expect(window.history.state).toMatchObject({ invite: { ticked: ['3', '2'] } })
    expect(window.location.pathname + window.location.search).toBe('/gatherings/5/invite')
    expect(window.history.length).toBe(entries)
    router.history.back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
  })

  it('leaves the limit of the browser on history writes to the router while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    stopClock()
    renderInBrowser('/gatherings/5/invite')
    const checkbox = await screen.findByRole('checkbox', { name: /Ada Lovelace/ })
    const write = vi.spyOn(History.prototype, 'replaceState')
    onTestFinished(() => write.mockRestore())
    for (let press = 0; press < 61; press += 1) fireEvent.click(checkbox)
    expect(write).toHaveBeenCalledTimes(50)
    expect(statusLine().textContent).toBe('1 of 3 active members selected')
    vi.setSystemTime(Date.now() + 30_000)
    fireEvent.click(checkbox)
    expect(write).toHaveBeenCalledTimes(51)
    expect(window.history.state).toMatchObject({ invite: { ticked: [] } })
  })

  it('counts no history write that the browser refused while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({})
    stopClock()
    renderInBrowser('/gatherings/5/invite')
    const checkbox = await screen.findByRole('checkbox', { name: /Ada Lovelace/ })
    const write = vi.spyOn(History.prototype, 'replaceState').mockImplementation(() => {
      throw new Error('refused')
    })
    onTestFinished(() => write.mockRestore())
    for (let press = 0; press < 50; press += 1) fireEvent.click(checkbox)
    write.mockRestore()
    fireEvent.click(checkbox)
    expect(window.history.state).toMatchObject({ invite: { ticked: ['3'] } })
  })

  it('keeps a tick removed beyond the limit on history writes once the organizer continues', async () => {
    refuseBrowserStorage()
    handlers({})
    stopClock()
    const rendered = renderInBrowser('/gatherings/5/invite')
    fireEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    for (let press = 0; press < 50; press += 1) fireEvent.click(box(/Hannah Grünewald/))
    expect(window.history.state).toMatchObject({ invite: { ticked: ['3', '2'] } })
    await continueToCheck()
    const { router } = reloadInBrowser(rendered)
    await screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
    await goBackToEntryOfChoice(router)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 3 active members selected'))
    expect(box(/Ada Lovelace/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('false')
  })

  it('says that no member is active whatever the search and the view are', async () => {
    openChoice({ list: [clara] })
    expect(await screen.findByText('No active members yet.')).toBeTruthy()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'xyz')
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(screen.getByText('No active members yet.')).toBeTruthy()
    expect(screen.queryByText('Nobody is selected yet.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset search and filters' })).toBeNull()
    expect(formatMessage([german], 'invite-no-active')).toBe('Noch keine aktiven Mitglieder.')
  })

  it('says that nobody is selected whatever the search is', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('radio', { name: 'Selected' }))
    expect(screen.getByText('Nobody is selected yet.')).toBeTruthy()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'xyz')
    expect(screen.getByText('Nobody is selected yet.')).toBeTruthy()
    expect(screen.queryByText(/No member matches/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset search and filters' })).toBeNull()
    expect(formatMessage([german], 'invite-none-selected')).toBe('Noch niemand ausgewählt.')
  })

  it('resets a search without a match in the view "Selected" to every member and keeps the tick', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'xyz')
    expect(screen.getByText('No member matches the search “xyz” and the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes()).toHaveLength(3)
    expect(screen.getByRole('checkbox', { name: /Ada Lovelace/ }).getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(search)
  })

  it('checks 12 members per section', async () => {
    const twelve = Array.from({ length: 12 }, (_, index) => ({
      ...member,
      id: 200 + index,
      firstName: `Singer${String(index).padStart(2, '0')}`,
      lastName: 'Lindner',
      sectionId: index < 5 ? 2 : index < 10 ? 1 : null,
    }))
    openChoice({ list: twelve })
    await waitFor(() => expect(rowBoxes()).toHaveLength(12))
    await applyPreselection(/All active members \(12\)/)
    await continueToCheck()
    expect(screen.getByText('12 members receive an invitation to Rehearsal weekend.')).toBeTruthy()
    expect(screen.getAllByText(/^(Soprano|Alto|No section): /).map((line) => line.textContent.split(':')[0])).toEqual(['Soprano', 'Alto', 'No section'])
    expect(screen.getByText('These are all active members who are not invited yet.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send 12 invitations' })).toBeTruthy()
  })

  it.each([
    ['cancelled', { ...weekend, cancelled: true }],
    ['ended', { ...weekend, ended: true }],
  ])('opens the overview for a %s gathering', async (_, gathering) => {
    const { router } = openChoice({ gathering })
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
  })

  it.each(['/gatherings/5/invite', '/gatherings/5/invite?step=check'])('opens the overview from %s for a gathering in a project', async (path) => {
    const { router } = openChoice({ gathering: { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] } }, path)
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(router.state.location.search).toEqual({})
  })

  it('moves the focus to the main heading once "Try again" loads the choice', async () => {
    handlers({})
    server.use(http.get('*/api/sections', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/gatherings/5/invite')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('checkbox', { name: /Ada Lovelace/ })
    await waitFor(() => expect(focusedHeading()).toBe('H1 Invite members'))
  })

  it('shows a failed list with a retry', async () => {
    openChoice()
    server.use(http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
  })
})

const expired = () => new HttpResponse(null, { status: 401 })

function storedInSession() {
  return JSON.stringify(sessionStorage)
}

async function signInAs(organizer: Member, heading: string) {
  await screen.findByRole('heading', { level: 1, name: 'Sign in' })
  handlers({})
  server.use(getCurrentSessionMockHandler(organizer), http.post('*/api/sessions', () => new HttpResponse(null, { status: 201 })))
  onTestFinished(() => window.history.replaceState(null, '', '/'))
  window.history.replaceState(null, '', '/sign-in#abc123')
  act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')))
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { level: 1, name: heading })
}

async function tickTwo() {
  await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
  await userEvent.click(box(/Hannah Grünewald/))
  expect(storedInSession()).toContain('ticked')
}

async function tickTwoAndSearch() {
  const rendered = openChoice()
  await tickTwo()
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'han')
  expect(storedInSession()).toContain('han')
  return rendered
}

async function signOutWith(status: number, sessionStatus = 401) {
  server.use(
    http.delete('*/api/session', () => {
      if (status === 204) server.use(http.get('*/api/session', () => new HttpResponse(null, { status: sessionStatus })))
      return new HttpResponse(null, { status })
    }),
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Menu' }))
  const menu = within(await screen.findByRole('dialog', { name: 'Menu' }))
  await userEvent.click(menu.getByRole('button', { name: 'Account of Miriam Çelik' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
}

async function choiceAfterGoingBack({ router }: ReturnType<typeof renderApp>) {
  act(() => router.history.go(-2))
  await screen.findByRole('checkbox', { name: /Ada Lovelace/ })
  return { status: statusLine().textContent, search: screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search members by name' }).value }
}

describe('stored choice at the end of the session', () => {
  it('shows another organizer no tick and no search after signing out', async () => {
    const rendered = await tickTwoAndSearch()
    await signOutWith(204)
    await signInAs(hannah, 'Gatherings')
    expect(await choiceAfterGoingBack(rendered)).toEqual({ status: '0 of 3 active members selected', search: '' })
    expect(storedInSession()).not.toMatch(/ticked|han/)
  })

  it('shows no tick and no search after the session expired in the step "Choice"', async () => {
    const rendered = await tickTwoAndSearch()
    server.use(http.get('*/api/session', expired), http.get('*/api/members', expired))
    await act(() => rendered.queryClient.invalidateQueries())
    await signInAs(miriam, 'Invite members')
    expect(await choiceAfterGoingBack(rendered)).toEqual({ status: '0 of 3 active members selected', search: '' })
    expect(storedInSession()).not.toMatch(/ticked|han/)
  })

  it('stores no choice any more after a reload that finds the session expired', async () => {
    handlers({})
    const rendered = renderInBrowser('/gatherings/5/invite')
    await tickTwo()
    server.use(http.get('*/api/session', expired))
    reloadInBrowser(rendered)
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(storedInSession()).not.toContain('ticked')
  })

  it('stores no choice any more after signing out while the session cannot be checked', async () => {
    await tickTwoAndSearch()
    await signOutWith(204, 500)
    await waitFor(() => expect(storedInSession()).not.toMatch(/ticked|han/))
  })

  it.each([
    ['member', '/members/new', ['First name', 'Last name', 'Mail address'], http.post('*/api/members', expired)],
    ['project', '/projects/new', ['Name'], http.post('*/api/projects', expired)],
    ['section', '/settings/sections/new', ['Name'], http.post('*/api/sections', expired)],
    ['setting', '/settings/ensemble', ['Name of the ensemble'], http.patch('*/api/settings', expired)],
    ['gathering', '/gatherings/5/edit', ['Title'], http.put('*/api/gatherings/5', expired)],
  ])('stores no choice any more after a refused save of a %s, also when the session cannot be checked', async (_, path, labels, refusedSave) => {
    const { router } = await tickTwoAndSearch()
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(0)), getReadSettingsMockHandler({ settings: [{ key: 'ensemble.name', source: 'default' }], mailPasswordSet: false }))
    await act(() => router.navigate({ to: path }))
    for (const label of labels) await userEvent.type(await screen.findByLabelText(label), 'new@example.org')
    server.use(http.get('*/api/session', failure), refusedSave)
    const alerts = recordAlerts()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(storedInSession()).not.toMatch(/ticked|han/))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(await screen.findByText('Your last change is not saved.')).toBeTruthy()
    expect([...alerts]).toEqual([])
  })

  it('stores no choice any more after a refused change of a role, also when the session cannot be checked', async () => {
    const { router } = await tickTwoAndSearch()
    server.use(getListOrganizersMockHandler([miriam.id]), http.put('*/api/members/2', () => HttpResponse.json(hannah)))
    await act(() => router.navigate({ to: '/members/$memberId', params: { memberId: '2' } }))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Organizer' }))
    server.use(http.get('*/api/session', failure), http.put('*/api/organizers/2', expired))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(storedInSession()).not.toMatch(/ticked|han/))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it.each(['locked', 'unconfirmed'])('opens the sign-in page and stores no choice any more when the settings read after a save refused as %s show the end of the session', async (code) => {
    const { router } = await tickTwoAndSearch()
    const settings = { settings: [{ key: 'retention.comment-days', value: '365', default: '30', source: 'database' as const }], mailPasswordSet: false }
    server.use(getReadSettingsMockHandler(settings))
    await act(() => router.navigate({ to: '/settings/retention' }))
    const days = (await screen.findAllByRole('textbox'))[0]!
    await userEvent.clear(days)
    await userEvent.type(days, '400')
    server.use(
      http.get('*/api/session', expired),
      http.patch('*/api/settings', () => refusal('retention.comment-days', code)),
      http.get('*/api/settings', expired),
    )
    const alerts = recordAlerts()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('You are signed out. Sign in again.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(storedInSession()).not.toMatch(/ticked|han/)
    expect([...alerts]).toEqual([])
  })

  it('names no failure at a send that shows the end of the session, also not after a new sign-in', async () => {
    recordInvite(401)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada Lovelace/ }))
    await continueToCheck()
    server.use(http.get('*/api/session', expired))
    const alerts = recordAlerts()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByText('Your last change is not saved.')).toBeTruthy()
    await signInAs(miriam, 'Invite members')
    expect([...alerts]).toEqual([])
  })

  it.each([
    ['gathering', /Summer concert/, http.get('*/api/gatherings/6/invitations', expired)],
    ['project', /Passion 2028/, http.get('*/api/projects/:id/line-up', expired)],
  ])('stores no choice any more after a preselection of a %s that shows the end of the session', async (_, preselection, refusedList) => {
    openChoice({ projects: [project(1, 'Passion 2028', 1)] })
    await tickTwo()
    server.use(http.get('*/api/session', expired), refusedList)
    const alerts = recordAlerts()
    await applyPreselection(preselection)
    expect(await screen.findByText('You are signed out. Sign in again.')).toBeTruthy()
    expect(storedInSession()).not.toContain('ticked')
    expect([...alerts]).toEqual([])
  })

  it('ticks nobody through a preselection that was still loading when the choices were cleared', async () => {
    openChoice({ projects: [project(1, 'Passion 2028', 1)], lineUp: [hannah] })
    const pending: (() => void)[] = []
    server.use(
      http.get('*/api/gatherings/6/invitations', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return HttpResponse.json([invitation(6, ada)])
      }),
    )
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(pending).toHaveLength(1))
    act(clearStoredChoices)
    for (const answer of pending) answer()
    await applyPreselection(/Passion 2028/)
    await waitFor(() => expect(box(/Hannah Grünewald/).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('1 applied. 1 of 3 active members selected')
  })

  it('keeps the ticks after a failed sign-out', async () => {
    openChoice()
    await tickTwo()
    await signOutWith(500)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull())
    expect(statusLine().textContent).toBe('2 of 3 active members selected')
  })
})

const preselectionTrigger = () => screen.getByRole('button', { name: /Apply a preselection/ })

describe('running preselection', () => {
  showSignsAtOnce()

  it('locks its button with the sign and leaves the list of members usable', async () => {
    openChoice()
    const source = heldRequest('*/api/gatherings/6/invitations')
    await screen.findByRole('checkbox', { name: /Miriam/ })
    server.use(source.handler)
    await applyPreselection(/Summer concert/)
    await waitFor(() => expect(spinningControls()).toEqual([preselectionTrigger()]))
    await userEvent.click(preselectionTrigger())
    expect(screen.queryByRole('option')).toBeNull()
    await userEvent.click(box(/Miriam/))
    expect(box(/Miriam/).getAttribute('aria-checked')).toBe('true')
    await source.asked()
    source.answer(HttpResponse.json([invitation(6, hannah)]))
    await waitFor(() => expect(box(/Hannah/).getAttribute('aria-checked')).toBe('true'))
    await waitFor(() => expect(isLocked(preselectionTrigger())).toBe(false))
  })

  it('locks nothing for all active members', async () => {
    openChoice()
    await applyPreselection(/All active members/)
    expect(statusLine().textContent).toBe('3 applied. 3 of 3 active members selected')
    expect(preselectionTrigger().hasAttribute('aria-disabled')).toBe(false)
    expect(spinningControls()).toEqual([])
  })
})
