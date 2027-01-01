// @vitest-environment jsdom
import { createMemoryHistory } from '@tanstack/react-router'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http, type RequestHandler } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentSessionQueryKey, getGetGatheringQueryKey, getListGatheringsQueryKey, getListMembersQueryKey, getListSectionsQueryKey, getOverviewQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListLineUpAtMockHandler,
  getListMembersMockHandler,
  getListOrganizersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, Member, Overview, OverviewRow } from '@/api/generated/model'
import { resultRendered } from '@/lib/resultRendered'
import { changeOverviewView } from '@/participation/overviewStore'
import { failure, gone } from '@/testing/answers'
import { focusedHeading, loadingRegion, openQuestion, pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'
import { stopClock } from '@/testing/stoppedClock'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: [],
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
const inProject: Gathering = { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Passion' }] }
const adaRow: OverviewRow = {
  invitationId: 40,
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: 'accepted',
  arrival: null,
  departure: null,
  beds: null,
  bedCount: null,
  comment: null,
  changedBy: null,
  changedAt: null,
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: false,
  notifiable: false,
  mail: 'sent',
}
const responses: Overview = {
  rows: [adaRow],
  totals: { accepted: 1, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
  sections: [],
  cancellationMails: 1,
  leftToInvite: 0,
}
const fourSections = ['Soprano', 'Alto', 'Tenor', 'Bass'].map((name, index) => ({ id: index + 1, name }))

const title = 'Rehearsal weekend'
const answered = '1 of 1 have answered'
const notLoading = 'The page is not loading right now'
const noAnswer = 'The server did not answer. Try again in a moment.'
const bothFailed = [`Responses: ${noAnswer}`, `Invitations: ${noAnswer}`]
const bothSentences = 'Everyone who has a mail about it is informed by mail. All responses are lost.'
const shapeKey = 'adunata.skeleton-shape'
const afterTheWait = 1030

const held = (data: string) => heldRequest(`*/api/${data}`)
const ofGathering = () => held('gatherings/5')
const ofResponses = () => held('gatherings/5/overview')
const ofLineUp = () => held('gatherings/5/line-up')

function serve(...first: RequestHandler[]) {
  server.use(
    ...first,
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListGatheringsMockHandler({ upcoming: [{ gathering: weekend, counts: { accepted: 1, tentative: 0, declined: 0, pending: 0, notified: 1 } }], past: [], projects: [] }),
    getGetGatheringMockHandler(weekend),
    getOverviewMockHandler(responses),
    getListMembersMockHandler([ada]),
    getListLineUpAtMockHandler([]),
    getListSectionsMockHandler([]),
    getListProjectsMockHandler([]),
  )
}

async function gatheringList(...first: RequestHandler[]) {
  serve(...first)
  const rendered = renderApp('/gatherings')
  const link = await screen.findByRole('link', { name: title })
  const clock = stopClock()
  return { ...rendered, link, clock }
}

async function pressedGathering(...first: RequestHandler[]) {
  const list = await gatheringList(...first)
  await userEvent.click(list.link)
  return list
}

const skeletons = () => document.querySelectorAll('[data-slot="skeleton-frame"]')
const skeletonPart = (name: string) => document.querySelector(`[data-slot="skeleton-frame"] [data-part="${name}"]`)
const queryTitle = () => screen.queryByRole('heading', { level: 1, name: title })
const listStands = () => screen.queryByRole('heading', { level: 1, name: 'Gatherings' }) !== null
const failedCard = () => screen.getByRole('heading', { level: 2, name: 'Responses' }).closest('section')!
const invitations = () => screen.getByRole('region', { name: /Invitations|Nobody invited yet|At this gathering/ })
const alerts = () => screen.getAllByRole('alert').map((region) => region.textContent).filter(Boolean)
const deletion = () => screen.getByRole('heading', { level: 2, name: 'Delete gathering' }).closest('section')!
const neighbourLinks = () => within(screen.getByRole('navigation', { name: 'Previous and next gathering', hidden: true })).getAllByRole('link', { hidden: true })
const neighbourTargets = () => neighbourLinks().map((link) => link.getAttribute('href'))
const lockedNeighbours = () => neighbourLinks().map((link) => [link.textContent, link.getAttribute('aria-disabled'), link.getAttribute('href')])
const bothLocked = [['Previous gathering', 'true', null], ['Next gathering', 'true', null]]
const remembered = () => JSON.parse(localStorage.getItem(shapeKey)!) as { state?: unknown }

async function skeletonOfResponses() {
  const { clock } = await pressedGathering(ofResponses().handler)
  await clock.pass(2000)
  await waitFor(() => expect(queryTitle()).toBeTruthy())
}

async function skeletonAfterPress(...first: RequestHandler[]) {
  const { clock } = await pressedGathering(...first)
  await clock.pass(2000)
  await waitFor(() => expect(skeletonPart('summary')).toBeTruthy())
}

async function returnWith(...first: RequestHandler[]) {
  const { clock, router, queryClient } = await pressedGathering()
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Search name' }), 'Becker')
  await userEvent.click(screen.getByRole('radio', { name: /^Accepted/ }))
  const page = router.state.location.pathname
  await act(() => router.navigate({ to: '/gatherings/$gatheringId/invitations/$invitationId', params: { gatheringId: '5', invitationId: '40' } }))
  server.use(...first)
  queryClient.removeQueries({ queryKey: getOverviewQueryKey(5) })
  act(() => void router.navigate({ to: page }))
  return clock
}

function searchAndFilter() {
  return [
    screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search name' }).value,
    screen.getByRole('radio', { name: /^Accepted/ }).getAttribute('aria-checked'),
  ]
}

afterEach(() => localStorage.clear())

describe('page of a gathering that loads', () => {
  it('appears complete in one step when everything arrives within the second', async () => {
    const [gathering, overview] = [ofGathering(), ofResponses()]
    const { clock } = await pressedGathering(gathering.handler, overview.handler)
    await gathering.asked()
    gathering.answer(HttpResponse.json(weekend))
    await clock.pass(900)
    expect(listStands()).toBe(true)
    overview.answer(HttpResponse.json(responses))
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(queryTitle()).toBeTruthy()
    expect(skeletons()).toHaveLength(0)
    expect(loadingRegion().textContent).toBe('')
  })

  it('asks for the responses and the line-up before the gathering has answered', async () => {
    const gathering = ofGathering()
    const requests = recordRequests(server)
    await pressedGathering(gathering.handler)
    await gathering.asked()
    expect(requests).toEqual(expect.arrayContaining(['GET /api/gatherings/5', 'GET /api/gatherings/5/overview', 'GET /api/gatherings/5/line-up']))
  })

  it('shows everything that needs only the gathering while its areas load', async () => {
    const { clock, container } = await pressedGathering(ofResponses().handler)
    await clock.pass(999)
    expect(listStands()).toBe(true)
    await clock.pass(1)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(screen.getByRole('link', { name: 'Edit gathering' })).toBeTruthy()
    expect(within(invitations()).getByRole('heading', { name: 'Invitations' })).toBeTruthy()
    expect(invitations().querySelectorAll('[data-slot="skeleton-frame"]')).toHaveLength(1)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel gathering' }).disabled).toBe(false)
    expect(within(deletion()).getByRole<HTMLButtonElement>('button', { name: 'Delete gathering' }).disabled).toBe(false)
    expect(skeletons()).toHaveLength(3)
    expect(loadingRegion().textContent).toBe('Part of the page is still loading.')
    expect(await violations(container)).toEqual([])
  })

  it('counts the second from the press when the loader of the pressed page leads to the gathering', async () => {
    const [gathering, overview] = [ofGathering(), ofResponses()]
    const { clock, router } = await gatheringList(gathering.handler, overview.handler)
    act(() => void router.navigate({ to: '/gatherings/$gatheringId/invite', params: { gatheringId: '5' } }))
    await gathering.asked()
    await clock.pass(900)
    gathering.answer(HttpResponse.json({ ...weekend, cancelled: true }))
    await overview.asked()
    await clock.pass(99)
    expect(listStands()).toBe(true)
    await clock.pass(1)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(skeletons().length).toBeGreaterThan(0)
  })

  it('appears after a late redirect of the pressed page while the check of a known session hangs', async () => {
    const [session, gathering] = [held('session'), ofGathering()]
    const { clock, router, queryClient } = await gatheringList()
    server.use(session.handler, gathering.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    act(() => void router.navigate({ to: '/gatherings/$gatheringId/invite', params: { gatheringId: '5' } }))
    await session.asked()
    await clock.pass(1000)
    await gathering.asked()
    await clock.pass(200)
    gathering.answer(HttpResponse.json({ ...weekend, cancelled: true }))
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(router.state.location.pathname).toBe('/gatherings/5')
  })

  it('names the section of a gathering in a project before anything else is there', async () => {
    const [overview, lineUp] = [ofResponses(), held('gatherings/5/line-up')]
    const { clock } = await pressedGathering(getGetGatheringMockHandler(inProject), overview.handler, lineUp.handler)
    await clock.pass(afterTheWait)
    await waitFor(() => expect(within(invitations()).getByRole('heading', { name: 'At this gathering' })).toBeTruthy())
    expect(invitations().querySelector('[data-slot="skeleton-frame"]')).toBeTruthy()
    expect(within(invitations()).getByRole<HTMLButtonElement>('button', { name: 'Cancel gathering' }).disabled).toBe(false)
  })

  it('stands as a skeleton of head and responses while the gathering is missing', async () => {
    const gathering = ofGathering()
    const { clock } = await pressedGathering(gathering.handler)
    await clock.pass(afterTheWait)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    expect(screen.queryByRole('heading', { name: 'Invitations' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Delete gathering' })).toBeNull()
    expect(document.title).toBe('Adunata')
    expect(within(screen.getByRole('navigation', { name: 'Parent pages' })).getAllByRole('listitem').map((step) => step.textContent)).toEqual(['Gatherings'])
    expect(loadingRegion().textContent).toBe('The page is loading.')
  })

  it('says first that the page loads, then that a part does and at last that everything is there', async () => {
    const [gathering, overview] = [ofGathering(), ofResponses()]
    const { clock } = await pressedGathering(gathering.handler, overview.handler)
    const region = loadingRegion()
    await clock.pass(2000)
    await waitFor(() => expect(region.textContent).toBe('The page is loading.'))
    gathering.answer(HttpResponse.json(weekend))
    await waitFor(() => expect(region.textContent).toBe('Part of the page is still loading.'))
    overview.answer(HttpResponse.json(responses))
    await clock.pass(500)
    await waitFor(() => expect(region.textContent).toBe('Everything is loaded.'))
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Parent pages' })).getByRole('link', { name: 'Gatherings' }))
    await waitFor(() => expect(listStands()).toBe(true))
    expect(loadingRegion()).toBe(region)
    expect(region.textContent).toBe('')
  })

  it('says again that a part loads after a return before the other page appeared', async () => {
    const [overview, members] = [ofResponses(), held('members')]
    const { clock, router, queryClient } = await pressedGathering(overview.handler)
    await clock.pass(1000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    server.use(members.handler, getListOrganizersMockHandler([]))
    await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey(), refetchType: 'none' })
    act(() => void router.navigate({ to: '/members' }))
    await members.asked()
    expect(loadingRegion().textContent).toBe('')
    act(() => router.history.back())
    await waitFor(() => expect(loadingRegion().textContent).toBe('Part of the page is still loading.'))
    await clock.pass(500)
    overview.answer(HttpResponse.json(responses))
    await waitFor(() => expect(loadingRegion().textContent).toBe('Everything is loaded.'))
  })

  it('keeps the region that announces it when the narrow frame gives way to the wide one', async () => {
    let signedIn = false
    serve(http.get('*/api/session', () => (signedIn ? HttpResponse.json(ada) : new HttpResponse(null, { status: 401 }))))
    const { router, queryClient } = renderApp('/sign-in')
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    const region = loadingRegion()
    signedIn = true
    queryClient.clear()
    await act(() => router.navigate({ to: '/gatherings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(loadingRegion()).toBe(region)
  })

  it('keeps the skeleton of an area for half a second', async () => {
    const overview = ofResponses()
    const { clock, queryClient } = await pressedGathering(overview.handler)
    await clock.pass(1000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    await clock.pass(100)
    overview.answer(HttpResponse.json(responses))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await clock.pass(399)
    expect(screen.queryByRole('heading', { level: 2, name: answered })).toBeNull()
    await clock.pass(1)
    expect(screen.getByRole('heading', { level: 2, name: answered })).toBeTruthy()
  })

  it('keeps a skeleton that returns after the content for half a second', async () => {
    const lineUp = held('gatherings/5/line-up')
    const { clock, queryClient } = await pressedGathering(lineUp.handler)
    await clock.pass(2000)
    await screen.findByRole('heading', { level: 2, name: answered })
    await waitFor(() => expect(skeletons()).toHaveLength(0))
    server.use(getGetGatheringMockHandler(inProject))
    act(() => void queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(5) }))
    await waitFor(() => expect(invitations().querySelector('[data-slot="skeleton-frame"]')).toBeTruthy())
    lineUp.answer(HttpResponse.json([]))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await clock.pass(499)
    expect(invitations().querySelector('[data-slot="skeleton-frame"]')).toBeTruthy()
    await clock.pass(1)
    expect(invitations().querySelector('[data-slot="skeleton-frame"]')).toBeNull()
  })

  it('shows its content on a second visit', async () => {
    const { router } = await pressedGathering()
    await screen.findByRole('heading', { level: 2, name: answered })
    act(() => router.history.back())
    await userEvent.click(await screen.findByRole('link', { name: title }))
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
  })

  it('keeps the skeleton of the responses through the navigation that takes the notice about invited members from the address', async () => {
    const overview = ofResponses()
    serve(overview.handler)
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    const clock = stopClock()
    const { router } = renderApp(history)
    await screen.findByRole('link', { name: title })
    act(() => void router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' }, state: { invited: 12 } }))
    await overview.asked()
    await clock.pass(1000)
    expect(await screen.findByText('12 members invited.')).toBeTruthy()
    const skeleton = skeletons()[0]
    expect(skeleton).toBeTruthy()
    await act(() => router.navigate({ to: '.', replace: true, state: {} }))
    await clock.pass(100)
    expect(skeletons()[0]).toBe(skeleton)
    expect(loadingRegion().textContent).toBe('Part of the page is still loading.')
  })
})

describe('links to the neighbours while the list of gatherings is missing', () => {
  const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
  const threeGatherings = {
    upcoming: [4, 5, 6].map((id) => ({ gathering: { ...weekend, id, title: `Gathering ${id}` }, counts })),
    past: [],
    projects: [],
  }

  it('are disabled after one second without a skeleton and get their targets once the list arrives', async () => {
    const list = held('gatherings')
    serve(list.handler)
    const clock = stopClock()
    renderApp('/gatherings/5')
    await list.asked()
    await clock.pass(999)
    expect(queryTitle()).toBeNull()
    await clock.pass(afterTheWait)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(lockedNeighbours()).toEqual(bothLocked)
    expect(skeletons()).toHaveLength(0)
    list.answer(HttpResponse.json(threeGatherings))
    await waitFor(() => expect(neighbourTargets()).toEqual(['/gatherings/4', '/gatherings/6']))
  })

  it('hold back neither the end of a cancellation nor the list without the gathering after a deletion while the list loads again', async () => {
    serve(
      getListGatheringsMockHandler(threeGatherings),
      http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 204 })),
      http.delete('*/api/gatherings/5', () => new HttpResponse(null, { status: 204 })),
    )
    renderApp('/gatherings/5')
    await openQuestion('Cancel gathering')
    const list = held('gatherings')
    server.use(list.handler, getGetGatheringMockHandler({ ...weekend, cancelled: true }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel gathering' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(list.count()).toBe(1))
    const question = await openQuestion('Delete gathering')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(screen.getByText('Rehearsal weekend was deleted.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Gathering 4' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Gathering 5' })).toBeNull()
    await waitFor(() => expect(list.count()).toBe(2))
    list.answer(HttpResponse.json({ ...threeGatherings, upcoming: threeGatherings.upcoming.slice(2) }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Gathering 4' })).toBeNull())
  })

  it('keep their targets after a deletion until the list of gatherings opens', async () => {
    serve(getListGatheringsMockHandler(threeGatherings), http.delete('*/api/gatherings/5', () => new HttpResponse(null, { status: 204 })))
    const { queryClient, router } = renderApp('/gatherings/5')
    await waitFor(() => expect(neighbourTargets()).toEqual(['/gatherings/4', '/gatherings/6']))
    const navigate = vi.spyOn(router, 'navigate').mockReturnValue(new Promise(() => {}))
    const question = await openQuestion('Delete gathering')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    await waitFor(() => expect(navigate).toHaveBeenCalled())
    await act(resultRendered)
    expect(JSON.stringify(queryClient.getQueryData(getListGatheringsQueryKey()))).not.toContain('Gathering 5')
    expect(neighbourTargets()).toEqual(['/gatherings/4', '/gatherings/6'])
  })

  it('do not hold back the notice about a member taken back while the list loads again', async () => {
    const ben = { invitationId: 42, memberId: 2, firstName: 'Ben', lastName: 'Adler', sectionId: null, active: true, status: 'pending' as const, notified: false, takenOut: true }
    serve(getGetGatheringMockHandler(inProject), getListLineUpAtMockHandler([ben]))
    renderApp('/gatherings/5')
    const takeBack = await screen.findByRole('button', { name: 'Take back Ben Adler' })
    const list = held('gatherings')
    server.use(list.handler, getListLineUpAtMockHandler([{ ...ben, takenOut: false }]), http.post('*/api/gatherings/5/line-up', () => HttpResponse.json({ takenOff: 0, takenBack: 1 })))
    await userEvent.click(takeBack)
    expect(await screen.findByText('Ben Adler stands at this gathering again, not notified yet.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'At this gathering' })))
    await waitFor(() => expect(list.count()).toBe(1))
  })

  it('keep their targets without a failure or a warning when the list fails to load again', async () => {
    serve(getListGatheringsMockHandler(threeGatherings))
    const { queryClient } = renderApp('/gatherings/5')
    await waitFor(() => expect(neighbourTargets()).toEqual(['/gatherings/4', '/gatherings/6']))
    server.use(http.get('*/api/gatherings', failure))
    await act(() => queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() }))
    expect(queryClient.getQueryState(getListGatheringsQueryKey())?.status).toBe('error')
    expect(neighbourTargets()).toEqual(['/gatherings/4', '/gatherings/6'])
    expect(alerts()).toEqual([])
  })

  it('are disabled without a failure when the list fails, and the rest of the page stays', async () => {
    serve(http.get('*/api/gatherings', failure))
    renderApp('/gatherings/5')
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(lockedNeighbours()).toEqual(bothLocked)
    expect(alerts()).toEqual([])
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Edit gathering' })).toBeTruthy()
  })
})

describe('request before the press', () => {
  it('goes out when the pointer rests on a link and is used by the press', async () => {
    const overview = ofResponses()
    const requests = recordRequests(server)
    const { link, clock } = await gatheringList(overview.handler)
    await userEvent.hover(link)
    await clock.pass(60)
    await overview.asked()
    await waitFor(() => expect(requests).toContain('GET /api/gatherings/5'))
    expect(listStands()).toBe(true)
    await clock.pass(3000)
    await userEvent.click(link)
    await clock.pass(900)
    expect(listStands()).toBe(true)
    overview.answer(HttpResponse.json(responses))
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(skeletons()).toHaveLength(0)
    expect(requests.filter((request) => request === 'GET /api/gatherings/5/overview')).toHaveLength(1)
  })

  it('leads to the skeleton of the page when the gathering is still missing one second after the press', async () => {
    const gathering = ofGathering()
    const { link, clock } = await gatheringList(gathering.handler)
    await userEvent.hover(link)
    await clock.pass(60)
    await gathering.asked()
    await clock.pass(3000)
    await userEvent.click(link)
    await clock.pass(999)
    expect(listStands()).toBe(true)
    await clock.pass(31)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    gathering.answer(HttpResponse.json(weekend))
    await clock.pass(500)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
  })

  it('waits for the gathering when the press comes while the session is still checked', async () => {
    const [session, gathering] = [held('session'), ofGathering()]
    const { link, clock, queryClient } = await gatheringList()
    server.use(session.handler, gathering.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    await userEvent.hover(link)
    await clock.pass(60)
    await session.asked()
    await userEvent.click(link)
    session.answer(HttpResponse.json(ada))
    await gathering.asked()
    await clock.pass(900)
    expect(listStands()).toBe(true)
    await clock.pass(130)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    gathering.answer(HttpResponse.json(weekend))
    await clock.pass(500)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
  })

  it.each([['a press', false], ['a press on a link under the pointer', true]])('leads to the skeleton one second after %s when the check of a known session still runs', async (_, hovers) => {
    const session = held('session')
    const { link, clock, queryClient } = await gatheringList()
    server.use(session.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    if (hovers) {
      await userEvent.hover(link)
      await clock.pass(60)
      await session.asked()
    }
    act(() => link.click())
    await session.asked()
    const overview = ofResponses()
    server.use(overview.handler)
    await clock.pass(900)
    expect(listStands()).toBe(true)
    await clock.pass(130)
    await waitFor(() => expect(skeletons().length).toBeGreaterThan(0))
    session.answer(HttpResponse.json(ada))
    await overview.asked()
    overview.answer(HttpResponse.json(responses))
    await clock.pass(500)
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
  })

  it.each([
    ['gets no answer', () => HttpResponse.error()],
    ['is answered with status 500', failure],
  ])('shows the page and keeps it when the check of a known session %s more than one second after the press', async (_, fail) => {
    const session = held('session')
    const { link, clock, queryClient } = await gatheringList()
    server.use(session.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    act(() => link.click())
    await session.asked()
    await clock.pass(afterTheWait)
    session.answer(fail())
    await waitFor(() => expect(queryClient.getQueryState(getCurrentSessionQueryKey())?.status).toBe('error'))
    await clock.pass(500)
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(screen.queryByText(notLoading)).toBeNull()
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
  })

  it('keeps a page that opened with a notice when the slow check of a known session fails', async () => {
    const session = held('session')
    serve()
    const { router, queryClient } = renderApp('/gatherings')
    await screen.findByRole('link', { name: title })
    const clock = stopClock()
    server.use(session.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    act(() => void router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' }, state: { takenOff: 'Ada Lovelace' } }))
    await session.asked()
    await clock.pass(afterTheWait)
    await clock.pass(500)
    expect(await screen.findByText(/Ada Lovelace .*taken off/)).toBeTruthy()
    await waitFor(() => expect(router.state.location.state.takenOff).toBeUndefined())
    session.answer(failure())
    await waitFor(() => expect(queryClient.getQueryState(getCurrentSessionQueryKey())?.status).toBe('error'))
    await waitFor(() => expect(router.state.status).toBe('idle'))
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy()
    expect(screen.getByText(/Ada Lovelace .*taken off/)).toBeTruthy()
    expect(screen.queryByText(notLoading)).toBeNull()
  })

  it('goes out again with the press after it failed and shows nothing before', async () => {
    let failing = true
    let asked = 0
    const { link, clock } = await gatheringList(
      http.get('*/api/gatherings/5', () => {
        asked += 1
        return failing ? failure() : HttpResponse.json(weekend)
      }),
    )
    await userEvent.hover(link)
    await clock.pass(60)
    await waitFor(() => expect(asked).toBe(1))
    await clock.pass(100)
    expect(listStands()).toBe(true)
    expect(screen.queryByText(noAnswer)).toBeNull()
    failing = false
    await userEvent.click(link)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
    expect(asked).toBe(2)
  })
})

describe('page of a gathering that fails', () => {
  it('shows the notice at once while the responses still load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const overview = ofResponses()
    await pressedGathering(http.get('*/api/gatherings/5', failure), overview.handler)
    expect(await screen.findByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
    expect(skeletons()).toHaveLength(0)
  })

  it('empties the region when the skeleton of the page ends in the notice', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const gathering = ofGathering()
    const { clock } = await pressedGathering(gathering.handler)
    await clock.pass(2000)
    await waitFor(() => expect(loadingRegion().textContent).toBe('The page is loading.'))
    gathering.answer(failure())
    expect(await screen.findByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
    await waitFor(() => expect(loadingRegion().textContent).toBe(''))
  })

  it('keeps the notice without a skeleton for as long as "Try again" runs', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, queryClient } = await pressedGathering(http.get('*/api/gatherings/5', failure))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const [gathering, overview] = [ofGathering(), ofResponses()]
    server.use(gathering.handler, overview.handler)
    await userEvent.click(retry)
    await gathering.asked()
    await clock.pass(3000)
    expect(screen.getByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
    expect(skeletons()).toHaveLength(0)
    await waitFor(async () => {
      await clock.pass(500)
      expect(queryClient.getQueryData(getListSectionsQueryKey())).toBeTruthy()
    })
    expect(skeletons()).toHaveLength(0)
    gathering.answer(HttpResponse.json(weekend))
    await waitFor(() => expect(queryTitle() ?? skeletons()[0]).toBeTruthy())
    expect(skeletons()).toHaveLength(0)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
  })
})

describe('area of the page of a gathering that fails', () => {
  it.each([
    ['with status 500', failure],
    ['without an answer', () => HttpResponse.error()],
  ])('shows the failure in both areas that need the overview and leaves the rest of the page usable when it fails %s', async (_, answer) => {
    const requests = recordRequests(server)
    await pressedGathering(http.get('*/api/gatherings/5/overview', answer))
    expect(await screen.findByRole('heading', { level: 2, name: 'Responses' })).toBeTruthy()
    expect(within(failedCard()).getByText(noAnswer).getAttribute('aria-hidden')).toBe('true')
    expect(within(failedCard()).getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(within(invitations()).getByRole('heading', { name: 'Invitations' })).toBeTruthy()
    expect(within(invitations()).getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(isLocked(within(invitations()).getByRole('button', { name: 'Cancel gathering' }))).toBe(false)
    expect(isLocked(within(deletion()).getByRole('button', { name: 'Delete gathering' }))).toBe(false)
    expect(deletion().textContent).toContain(bothSentences)
    await waitFor(() => expect(alerts()).toEqual(bothFailed))
    expect(requests.filter((request) => request === 'GET /api/gatherings/5/overview')).toHaveLength(1)
  })

  it('fills the region of its failure only after the page appeared', async () => {
    const gathering = ofGathering()
    await pressedGathering(gathering.handler, http.get('*/api/gatherings/5/overview', failure))
    await gathering.asked()
    const texts: string[] = []
    const observer = new MutationObserver((changes) => {
      for (const { addedNodes } of changes) {
        for (const node of addedNodes) {
          if (node instanceof Element) node.querySelectorAll('[role="alert"].sr-only').forEach((region) => texts.push(region.textContent))
        }
      }
    })
    const appeared = new Promise<void>((resolve) => {
      new MutationObserver(() => {
        if (texts.length > 0) resolve()
      }).observe(document.body, { subtree: true, childList: true })
    })
    observer.observe(document.body, { subtree: true, childList: true })
    gathering.answer(HttpResponse.json(weekend))
    await act(() => appeared)
    observer.disconnect()
    expect(texts.every((text) => text === '')).toBe(true)
    await waitFor(() => expect(alerts()).toEqual(bothFailed))
  })

  it('keeps its failure while the retry runs and gives the heading the focus once it works', async () => {
    const { clock } = await pressedGathering(http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    const overview = ofResponses()
    server.use(overview.handler)
    await pressWithFocusOnBody(within(failedCard()).getByRole('button', { name: 'Try again' }))
    await overview.asked()
    await clock.pass(2000)
    expect(isLocked(within(failedCard()).getByRole('button', { name: 'Try again' }))).toBe(true)
    expect(skeletons()).toHaveLength(0)
    overview.answer(HttpResponse.json(responses))
    await waitFor(() => expect(focusedHeading()).toBe(`H2 ${answered}`))
    expect(alerts()).toEqual([])
    expect(loadingRegion().textContent).toBe('')
  })

  it('keeps its failure and returns the focus to "Try again" when the retry fails too', async () => {
    await pressedGathering(http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    const retry = within(failedCard()).getByRole<HTMLButtonElement>('button', { name: 'Try again' })
    await pressWithFocusOnBody(retry)
    await waitFor(() => expect(document.activeElement).toBe(retry))
    expect(isLocked(retry)).toBe(false)
  })

  it('shows the responses while the line-up failed', async () => {
    await pressedGathering(getGetGatheringMockHandler(inProject), http.get('*/api/gatherings/5/line-up', failure))
    expect(await screen.findByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(within(invitations()).getByRole('heading', { name: 'At this gathering' })).toBeTruthy()
    expect(within(invitations()).getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(within(invitations()).getByRole('button', { name: 'Cancel gathering' })).toBeTruthy()
  })

  it('loads only its own data again when both failed', async () => {
    const { container } = await pressedGathering(getGetGatheringMockHandler(inProject), http.get('*/api/gatherings/5/line-up', failure), http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    expect(await violations(container)).toEqual([])
    server.use(getOverviewMockHandler(responses))
    const requests = recordRequests(server)
    await userEvent.click(within(failedCard()).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(focusedHeading()).toBe(`H2 ${answered}`))
    expect(requests).toEqual(['GET /api/gatherings/5/overview'])
    expect(within(invitations()).getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('loads the overview once for both areas that need it', async () => {
    await pressedGathering(http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    server.use(getOverviewMockHandler(responses))
    const requests = recordRequests(server)
    await userEvent.click(within(invitations()).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Invitations'))
    expect(requests).toEqual(['GET /api/gatherings/5/overview'])
    expect(screen.getByRole('heading', { level: 2, name: answered })).toBeTruthy()
    expect(within(invitations()).getByText('Every active member is invited.')).toBeTruthy()
    expect(alerts()).toEqual([])
  })

  it('shows no failure of the list of members in a project, which it does not need there', async () => {
    await pressedGathering(getGetGatheringMockHandler(inProject), http.get('*/api/members', failure))
    expect(await screen.findByRole('link', { name: 'Set the line-up at this gathering' })).toBeTruthy()
    expect(alerts()).toEqual([])
  })

  it.each(['line-up', 'sections'])('shows no failure of the %s outside of a project, which it does not need there', async (data) => {
    await pressedGathering(http.get(data === 'line-up' ? '*/api/gatherings/5/line-up' : '*/api/sections', failure))
    expect(await within(invitations()).findByText('Every active member is invited.')).toBeTruthy()
    expect(alerts()).toEqual([])
  })

  it('announces no end of the loading when one area fails and the other one arrives', async () => {
    const [overview, lineUp] = [ofResponses(), ofLineUp()]
    const { clock } = await pressedGathering(getGetGatheringMockHandler(inProject), overview.handler, lineUp.handler)
    await clock.pass(2000)
    await waitFor(() => expect(loadingRegion().textContent).toBe('Part of the page is still loading.'))
    lineUp.answer(failure())
    overview.answer(HttpResponse.json(responses))
    await screen.findByRole('heading', { level: 2, name: answered })
    await within(invitations()).findByRole('button', { name: 'Try again' })
    expect(loadingRegion().textContent).toBe('')
  })
})

describe('focus while the page of a gathering loads', () => {
  it('goes to the main area when the pressed link is gone and to the title once it is there', async () => {
    const gathering = ofGathering()
    const { clock } = await pressedGathering(gathering.handler)
    await clock.pass(afterTheWait)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
    await clock.pass(500)
    gathering.answer(HttpResponse.json(weekend))
    await waitFor(() => expect(focusedHeading()).toBe(`H1 ${title}`))
  })

  it('stays on a control that is still on the page', async () => {
    wideContainers()
    const gathering = ofGathering()
    const { clock, router } = await gatheringList(gathering.handler)
    const link = within(screen.getByRole('navigation', { name: 'Main navigation' })).getAllByRole('link')[0]!
    act(() => link.focus())
    act(() => void router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await gathering.asked()
    await clock.pass(afterTheWait)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    expect(document.activeElement).toBe(link)
  })

  it('moves nowhere on the first page of a visit', async () => {
    const gathering = ofGathering()
    serve(gathering.handler)
    const clock = stopClock()
    renderApp('/gatherings/5')
    await gathering.asked()
    await clock.pass(afterTheWait)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    expect(document.activeElement).toBe(document.body)
  })

  it('stays where the person put it when an area arrives', async () => {
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(0)))
    const overview = ofResponses()
    const { clock } = await pressedGathering(overview.handler)
    await clock.pass(2000)
    const edit = await screen.findByRole('link', { name: 'Edit gathering' })
    await waitFor(() => expect(focusedHeading()).toBe(`H1 ${title}`))
    act(() => edit.focus())
    overview.answer(HttpResponse.json(responses))
    await clock.pass(500)
    await screen.findByRole('heading', { level: 2, name: answered })
    expect(document.activeElement).toBe(edit)
  })
})

describe('remembered shape of the skeleton', () => {
  it('holds two numbers and one yes or no value after a visit to a gathering in a project', async () => {
    await pressedGathering(getGetGatheringMockHandler(inProject), getOverviewMockHandler({ ...responses, sections: fourSections }))
    await screen.findByRole('heading', { level: 2, name: answered })
    await waitFor(() => expect(remembered()).toEqual({ sections: 4, projects: true, lineUp: 0 }))
  })

  it('knows from a cancelled gathering in a project that projects exist while the line-up has no answer', async () => {
    await pressedGathering(getGetGatheringMockHandler({ ...inProject, cancelled: true }), held('gatherings/5/line-up').handler)
    await screen.findByRole('heading', { level: 2, name: answered })
    await waitFor(() => expect(remembered()).toEqual({ sections: 0, projects: true, lineUp: 0 }))
  })

  it('keeps the size of the last line-up on a visit to a gathering without a project', async () => {
    localStorage.setItem(shapeKey, JSON.stringify({ sections: 4, projects: true, lineUp: 3 }))
    await pressedGathering()
    await screen.findByRole('heading', { level: 2, name: answered })
    await waitFor(() => expect(remembered()).toEqual({ sections: 0, projects: false, lineUp: 3 }))
  })

  it('draws the staffing with a row for each section of the last visit', async () => {
    localStorage.setItem(shapeKey, JSON.stringify({ sections: 4, projects: false, lineUp: 0 }))
    await skeletonOfResponses()
    expect(document.querySelectorAll('[data-part="staffing-row"]')).toHaveLength(4)
  })

  it.each(['', '{"sections":-1,"projects":false,"lineUp":0}', '{"sections":"4","projects":false,"lineUp":0}', 'null'])('counts the record %j as a first visit', async (record) => {
    if (record) localStorage.setItem(shapeKey, record)
    await skeletonOfResponses()
    expect(document.querySelector('[data-part="search"]')).toBeTruthy()
    expect(document.querySelector('[data-part="staffing"]')).toBeNull()
  })
})

describe('lines that the skeleton knows from the gathering list', () => {
  const counts = { accepted: 1, tentative: 0, declined: 0, pending: 0, notified: 1 }
  const listOf = (gathering: Gathering, pending = 0) => ({ upcoming: [{ gathering, counts: { ...counts, pending } }], past: [], projects: [] })

  it('state that a gathering is cancelled and leave no place for the button to edit', async () => {
    await skeletonAfterPress(getListGatheringsMockHandler(listOf({ ...weekend, cancelled: true })), ofGathering().handler)
    expect(skeletonPart('cancelled')).toBeTruthy()
    expect(skeletonPart('edit')).toBeNull()
  })

  it('appear as soon as the list arrives before the gathering on a direct visit', async () => {
    const list = held('gatherings')
    serve(list.handler, ofGathering().handler)
    const clock = stopClock()
    renderApp('/gatherings/5')
    await list.asked()
    await clock.pass(2000)
    await waitFor(() => expect(skeletonPart('summary')).toBeTruthy())
    expect([skeletonPart('edit'), skeletonPart('description')]).toEqual([null, null])
    list.answer(HttpResponse.json(listOf({ ...weekend, description: 'Bring your sheets.' })))
    await waitFor(() => expect(skeletonPart('description')).toBeTruthy())
    expect(skeletonPart('edit')).toBeTruthy()
  })

  it.each([
    ['a place', 'pending members', weekend, 4, true],
    ['no place', 'no pending member', weekend, 0, false],
    ['no place', 'pending members after the deadline', { ...weekend, deadlinePassed: true }, 4, false],
  ])('hold %s for the actions of the summary with %s', async (_, __, gathering, pending, shows) => {
    await skeletonAfterPress(getListGatheringsMockHandler(listOf(gathering, pending)), getGetGatheringMockHandler(gathering), ofResponses().handler)
    expect(skeletonPart('actions') !== null).toBe(shows)
  })

  it('hold no place for the actions of a gathering that was cancelled after the list had loaded', async () => {
    await skeletonAfterPress(getListGatheringsMockHandler(listOf(weekend, 4)), getGetGatheringMockHandler({ ...weekend, cancelled: true }), ofResponses().handler)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(skeletonPart('actions')).toBeNull()
  })

  it('hold no heading of a group once the organizer chose no groups', async () => {
    const clock = await returnWith(ofResponses().handler)
    await clock.pass(2000)
    await waitFor(() => expect(skeletonPart('group')).toBeTruthy())
    expect(skeletonPart('group-heading')).toBeTruthy()
    act(() => changeOverviewView(5, { grouping: 'none' }))
    expect(skeletonPart('group-heading')).toBeNull()
  })
})

describe('search and filters of the responses', () => {
  it('stay when the responses show a skeleton on the return', async () => {
    const overview = ofResponses()
    const clock = await returnWith(overview.handler)
    await overview.asked()
    await clock.pass(2000)
    await waitFor(() => expect(skeletons()).toHaveLength(3))
    overview.answer(HttpResponse.json(responses))
    await screen.findByRole('heading', { level: 2, name: answered })
    expect(searchAndFilter()).toEqual(['Becker', 'true'])
  })

  it('stay when the responses fail on the return and load again', async () => {
    await returnWith(http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    server.use(getOverviewMockHandler(responses))
    await userEvent.click(within(failedCard()).getByRole('button', { name: 'Try again' }))
    await screen.findByRole('heading', { level: 2, name: answered })
    expect(searchAndFilter()).toEqual(['Becker', 'true'])
  })
})

describe('deletion while the responses are missing', () => {
  it('names both consequences and deletes the gathering while the responses load', async () => {
    const { clock, router } = await pressedGathering(ofResponses().handler, http.delete('*/api/gatherings/5', () => new HttpResponse(null, { status: 204 })))
    await clock.pass(2000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    expect(deletion().querySelector('[data-slot="skeleton"]')).toBeTruthy()
    const question = await openQuestion('Delete gathering')
    expect(screen.getByRole('alertdialog', { name: `Delete ${title}?`, description: bothSentences })).toBe(question)
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it.each([
    ['cancelled', { cancelled: true }],
    ['ended', { begun: true, ended: true }],
  ])('names only the responses of a gathering that is %s', async (_, state) => {
    await pressedGathering(getGetGatheringMockHandler({ ...weekend, ...state }), http.get('*/api/gatherings/5/overview', failure))
    await screen.findByRole('heading', { level: 2, name: 'Responses' })
    expect(within(deletion()).getByText('All responses are lost.')).toBeTruthy()
    expect(deletion().textContent).not.toContain('informed by mail')
  })

  it('shows no failure between the deletion and the list when the responses are gone', async () => {
    const [overview, list] = [ofResponses(), held('gatherings')]
    let deleted = false
    const { clock, router } = await pressedGathering(
      overview.handler,
      http.delete('*/api/gatherings/5', () => {
        deleted = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await clock.pass(2000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    server.use(list.handler, http.get('*/api/gatherings/5/overview', gone))
    const question = await openQuestion('Delete gathering')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    await waitFor(() => expect(deleted).toBe(true))
    overview.answer(gone())
    await list.asked()
    await clock.pass(2000)
    expect(document.body.textContent).not.toContain(noAnswer)
    list.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })
  it.each([
    ['line-up', 'gatherings/5/line-up'],
    ['sections', 'sections'],
  ])('shows no failure between the deletion and the list when the request for the %s fails', async (_, data) => {
    const [missing, list] = [held(data), held('gatherings')]
    const { clock, router } = await pressedGathering(getGetGatheringMockHandler(inProject), missing.handler, http.delete('*/api/gatherings/5', () => new HttpResponse(null, { status: 204 })))
    await clock.pass(2000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    server.use(list.handler)
    const question = await openQuestion('Delete gathering')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    await list.asked()
    missing.answer(failure())
    await clock.pass(2000)
    expect(document.body.textContent).not.toContain(noAnswer)
    list.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('shows no failure when the responses are gone while the sign of the deletion still stands', async () => {
    const [overview, deletionAnswer, list] = [ofResponses(), heldRequest('*/api/gatherings/5', 'delete'), held('gatherings')]
    const { clock, router } = await pressedGathering(overview.handler, deletionAnswer.handler)
    await clock.pass(2000)
    await waitFor(() => expect(queryTitle()).toBeTruthy())
    server.use(list.handler)
    const question = await openQuestion('Delete gathering')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete gathering' }))
    await deletionAnswer.asked()
    await clock.pass(1000)
    overview.answer(gone())
    await clock.pass(100)
    deletionAnswer.answer(new HttpResponse(null, { status: 204 }))
    await clock.pass(100)
    expect(list.count()).toBe(0)
    await clock.pass(2000)
    await list.asked()
    expect(document.body.textContent).not.toContain(noAnswer)
    list.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })
})
