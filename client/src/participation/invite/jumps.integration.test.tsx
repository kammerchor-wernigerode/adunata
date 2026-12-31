// @vitest-environment jsdom
import { createMemoryHistory, type RouterHistory } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, Member } from '@/api/generated/model'
import { useActions } from '@/hooks/actionStore'
import { recordSent } from './sentInvitations'
import { renderApp } from '@/testing/app'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'a@example.org', language: 'en', active: true, sectionId: null }
const ben: Member = { ...ada, id: 2, firstName: 'Ben', lastName: 'Adler' }
const organizer: Member = { ...ada, id: 3, firstName: 'Clara', lastName: 'Schumann' }
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

type Invitation = { kind: 'gatherings' | 'projects'; id: number }
type Step = 'choice' | 'check'

const rehearsal: Invitation = { kind: 'gatherings', id: 5 }
const concert: Invitation = { kind: 'gatherings', id: 6 }
const oratorio: Invitation = { kind: 'projects', id: 7 }
const passion: Invitation = { kind: 'projects', id: 8 }

function gathering(id: number): Gathering {
  return {
    id,
    title: `Gathering ${id}`,
    places: ['Wernigerode'],
    placesProbable: false,
    daysProbable: false,
    description: null,
    start: { date: '2027-03-12' },
    end: { date: '2027-03-12' },
    cancelled: false,
    deadlinePassed: false,
    begun: false,
    ended: false,
    projectIds: [],
    projects: [],
  }
}

function serveInvitations() {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(organizer),
    getListMembersMockHandler([ada, ben]),
    getListSectionsMockHandler([]),
    getListProjectsMockHandler([]),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getGetGatheringCountsMockHandler(counts),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }),
    http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(gathering(Number(params.id)))),
    http.get('*/api/gatherings/:id/invitations', () => HttpResponse.json([])),
    http.get('*/api/projects/:id', ({ params }) =>
      HttpResponse.json({ id: Number(params.id), name: `Project ${String(params.id)}`, description: null, firstDay: null, lastDay: null, gatheringCount: 1, past: false, activeLineUpCount: 0 }),
    ),
    http.get('*/api/projects/:id/gatherings', () => HttpResponse.json({ upcoming: [{ gathering: gathering(31), counts, otherProjects: [] }], pastAndCancelled: [] })),
    http.get('*/api/projects/:id/line-up', () => HttpResponse.json([])),
    http.get('*/api/projects/:id/asked', () => HttpResponse.json([])),
    http.get('*/api/projects/:id/shortlist', () => HttpResponse.json([])),
  )
}

function holdPage({ kind, id }: Invitation) {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get(`*/api/${kind}/${id}`, async () => {
      await released
    }),
  )
  return release
}

function recordInvites(status = 201) {
  const sent: string[] = []
  server.use(
    http.post('*/api/:kind/:id/invitations', async ({ params, request }) => {
      const { memberIds } = (await request.json()) as { memberIds: number[] }
      sent.push(`${String(params.kind)}/${String(params.id)}: ${memberIds.join()}`)
      return status === 201 ? HttpResponse.json({ count: memberIds.length }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return sent
}

function holdInvites({ kind, id }: Invitation, status: number) {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  const sent = recordInvites()
  server.use(
    http.post(`*/api/${kind}/${id}/invitations`, async () => {
      sent.push(`${kind}/${id}`)
      await released
      return status === 201 ? HttpResponse.json({ count: 1 }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return { sent, release }
}

const nameOf = ({ kind, id }: Invitation) => `${kind === 'gatherings' ? 'Gathering' : 'Project'} ${id}`
const checkOf = (invitation: Invitation) => screen.findByText(new RegExp(`invitation to ${nameOf(invitation)}`))
const sendButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Send invitation' })
const backButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Back to the choice' })
const failure = 'The invitations were not sent. Try again.'

const addressOf = ({ kind, id }: Invitation) => `/${kind}/${id}/invite`
const memberOf = (invitation: Invitation, first: Invitation) => (invitation === first ? ada : ben)

function historyOf(first: Invitation, second: Invitation, flow?: string) {
  const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
  for (const invitation of [first, second]) {
    const invite = { ticked: [String(memberOf(invitation, first).id)], search: '', view: 'all' as const }
    const inviteFlow = invitation === second ? flow : undefined
    history.push(addressOf(invitation), { invite, inviteFlow })
    history.push(`${addressOf(invitation)}?step=check`, { invite, inviteFlow, checkFromChoice: true })
  }
  return history
}

function openAt(history: RouterHistory, entry: number) {
  serveInvitations()
  history.go(entry - (history.length - 1))
  return renderApp(history).router
}

const entryOf = (invitation: Invitation, step: Step, first: Invitation) => (invitation === first ? 1 : 3) + (step === 'check' ? 1 : 0)

async function chosenIn(step: Step) {
  await screen.findByRole('button', { name: step === 'check' ? 'Send invitation' : 'Continue' })
  return [ada, ben].filter(({ firstName }) =>
    step === 'check' ? screen.queryByText(new RegExp(firstName)) : screen.queryByRole('checkbox', { name: new RegExp(firstName), checked: true }),
  )
}

const steps: Step[] = ['choice', 'check']
const jumps = [
  { pair: 'two gatherings', first: rehearsal, second: concert },
  { pair: 'a gathering and a project', first: rehearsal, second: oratorio },
  { pair: 'two projects', first: oratorio, second: passion },
].flatMap(({ pair, first, second }) =>
  ['back', 'forward'].flatMap((direction) =>
    steps.flatMap((fromStep) =>
      steps.map((toStep) => ({ pair, direction, fromStep, toStep, first, from: direction === 'back' ? second : first, to: direction === 'back' ? first : second })),
    ),
  ),
)

describe('jump in the history between two invitations', () => {
  it.each(jumps)('offers no step of $pair until the other page has loaded: $direction from $fromStep to $toStep', async ({ first, from, to, fromStep, toStep }) => {
    const start = entryOf(from, fromStep, first)
    const router = openAt(historyOf(first, first === from ? to : from), start)
    const sent = recordInvites()
    expect(await chosenIn(fromStep)).toEqual([memberOf(from, first)])

    const release = holdPage(to)
    act(() => router.history.go(entryOf(to, toStep, first) - start))
    await waitFor(() => expect(router.state.location.pathname).toBe(addressOf(to)))
    const keepsCheck = fromStep === 'check'
    expect(screen.queryAllByText(new RegExp(memberOf(from, first).firstName))).toHaveLength(keepsCheck ? 1 : 0)
    expect(screen.queryAllByText(new RegExp(memberOf(to, first).firstName))).toEqual([])
    expect(screen.queryAllByRole<HTMLButtonElement>('button', { name: 'Send invitation' }).map(({ disabled }) => disabled)).toEqual(keepsCheck ? [true] : [])
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
    expect(screen.queryAllByRole('checkbox')).toEqual([])

    release()
    if (toStep === 'check') await checkOf(to)
    expect(await chosenIn(toStep)).toEqual([memberOf(to, first)])
    if (toStep === 'choice') await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(sent).toEqual([`${to.kind}/${to.id}: ${memberOf(to, first).id}`]))
  })

  it('drops the alert about a failed send when the history moves to another invitation', async () => {
    const router = openAt(historyOf(rehearsal, concert), entryOf(concert, 'check', rehearsal))
    recordInvites(500)
    await userEvent.click(await screen.findByRole('button', { name: 'Send invitation' }))
    expect(await screen.findByText('The invitations were not sent. Try again.')).toBeTruthy()
    act(() => router.history.go(-2))
    await screen.findByText(/invitation to Gathering 5/)
    expect(await chosenIn('check')).toEqual([ada])
    expect(screen.queryByText('The invitations were not sent. Try again.')).toBeNull()
  })

  it('keeps the address of a sent invitation when the history moves to it from another project', async () => {
    const router = openAt(historyOf(oratorio, passion, 'sent flow'), entryOf(oratorio, 'check', oratorio))
    await screen.findByText(/invitation to Project 7/)
    recordSent('sent flow')
    act(() => router.history.go(2))
    await screen.findByText('0 of 2 active members selected', { selector: 'p:not([role]) span' })
    expect(router.history.location.pathname).toBe('/projects/8/invite')
  })
})

async function sendAndJumpAway(first: Invitation, second: Invitation, status = 201) {
  const router = openAt(historyOf(first, second), entryOf(first, 'check', first))
  const held = holdInvites(first, status)
  await checkOf(first)
  await userEvent.click(sendButton())
  await waitFor(() => expect(held.sent).toHaveLength(1))
  act(() => router.history.go(2))
  await checkOf(second)
  return { router, ...held }
}

async function sendAndGoBackToChoice(first: Invitation, second: Invitation) {
  const router = openAt(historyOf(first, second), entryOf(first, 'check', first))
  const { sent, release } = holdInvites(first, 500)
  await checkOf(first)
  await userEvent.click(sendButton())
  await waitFor(() => expect(sent).toHaveLength(1))
  act(() => router.history.back())
  await screen.findByRole('checkbox', { name: /Ada/, checked: true })
  return { router, release }
}

async function press(...names: RegExp[]) {
  for (const name of names) await userEvent.click(screen.getByRole('checkbox', { name }))
}

describe('send of an invitation that still runs', () => {
  const pairs = [
    { pair: 'two projects', first: oratorio, second: passion },
    { pair: 'two gatherings', first: rehearsal, second: concert },
  ]

  it.each(pairs)('sends once and opens the next page after a jump away and back between $pair', async ({ first, second }) => {
    const { router, sent, release } = await sendAndJumpAway(first, second)
    act(() => router.history.go(-2))
    await checkOf(first)
    expect(isLocked(sendButton())).toBe(true)
    await userEvent.click(sendButton())
    release()
    await screen.findByText('One member invited.')
    expect(router.state.location.pathname).toBe(`/${first.kind}/${first.id}`)
    expect(sent).toHaveLength(1)
  })

  it.each(pairs)('leaves the other one of $pair free to send', async ({ first, second }) => {
    const { router, sent, release } = await sendAndJumpAway(first, second)
    expect(sendButton().disabled).toBe(false)
    await userEvent.click(sendButton())
    await waitFor(() => expect(sent).toEqual([`${first.kind}/${first.id}`, `${second.kind}/${second.id}: ${ben.id}`]))
    await screen.findByRole('heading', { level: 1, name: nameOf(second) })
    release()
    await screen.findByRole('heading', { level: 1, name: nameOf(first) })
    await waitFor(() => expect(router.state).toMatchObject({ status: 'idle', location: { pathname: `/${first.kind}/${first.id}` } }))
  })

  it.each(pairs)('shows its failure for $first.kind after the ticks changed while it ran', async ({ first, second }) => {
    const { release } = await sendAndGoBackToChoice(first, second)
    await press(/Ben/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(first)
    release()
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Send 2 invitations' }))).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it.each(pairs)('shows its failure for $first.kind after the only member was exchanged while it ran', async ({ first, second }) => {
    const { release } = await sendAndGoBackToChoice(first, second)
    await press(/Ada/, /Ben/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(first)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it.each(pairs)('shows no failure for $first.kind with a selection begun anew while it ran', async ({ first, second }) => {
    const { router, release } = await sendAndGoBackToChoice(first, second)
    await press(/Ada/)
    act(() => router.history.push('/gatherings'))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /Ada/ })).toBeNull())
    act(() => router.history.push(addressOf(first)))
    await screen.findByRole('checkbox', { name: /Ada/, checked: false })
    await press(/Ada/, /Ben/, /Ada/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(first)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeNull()
  })

  it.each(pairs)('shows its failure after a jump away and back between $pair', async ({ first, second }) => {
    const { router, release } = await sendAndJumpAway(first, second, 500)
    act(() => router.history.go(-2))
    await checkOf(first)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it.each(pairs)('shows a failure that arrived while the other one of $pair was open only on its own page', async ({ first, second }) => {
    const { router, release } = await sendAndJumpAway(first, second, 500)
    release()
    await waitFor(() => expect(Object.values(useActions.getState()).some((action) => action.failure)).toBe(true))
    expect(screen.queryByText(failure)).toBeNull()
    expect(sendButton().disabled).toBe(false)
    act(() => router.history.go(-2))
    await checkOf(first)
    expect(screen.getByText(failure)).toBeTruthy()
    expect(sendButton().disabled).toBe(false)
  })
})

describe('step "Check" that is being left', () => {
  it.each([
    { kind: 'a gathering', first: rehearsal, second: concert },
    { kind: 'a project', first: oratorio, second: passion },
  ])('stays without working buttons for $kind until the next page shows and works again after a return', async ({ first, second }) => {
    const router = openAt(historyOf(first, second), entryOf(first, 'check', first))
    await checkOf(first)
    const release = holdPage(second)
    act(() => router.history.go(1))
    await waitFor(() => expect(router.state.location.pathname).toBe(addressOf(second)))
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(await chosenIn('check')).toEqual([ada])
    expect([sendButton().disabled, backButton().disabled]).toEqual([true, true])

    act(() => router.history.go(-1))
    await waitFor(() => expect(sendButton().disabled).toBe(false))
    expect(backButton().disabled).toBe(false)
    expect(await chosenIn('check')).toEqual([ada])

    act(() => router.history.go(1))
    await waitFor(() => expect(sendButton().disabled).toBe(true))
    release()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
  })
})

describe('sign of a send that still runs', () => {
  showSignsAtOnce()

  it('stands on "Send invitation" at once after a return', async () => {
    const { router, sent, release } = await sendAndJumpAway(rehearsal, concert)
    expect(spinningControls()).toEqual([])
    act(() => router.history.go(-2))
    await checkOf(rehearsal)
    expect(spinningControls()).toEqual([sendButton()])
    await userEvent.click(sendButton())
    release()
    await screen.findByText('One member invited.')
    expect(sent).toHaveLength(1)
  })
})
