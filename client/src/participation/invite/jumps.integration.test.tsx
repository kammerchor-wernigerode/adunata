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
import { renderApp } from '@/testing/app'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'a@example.org', language: 'en', active: true, sectionId: null }
const ben: Member = { ...ada, id: 2, firstName: 'Ben', lastName: 'Adler' }
const organizer: Member = { ...ada, id: 3, firstName: 'Clara', lastName: 'Schumann' }
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

type Invitation = { id: number }
type Step = 'choice' | 'check'

const rehearsal: Invitation = { id: 5 }
const concert: Invitation = { id: 6 }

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
  )
}

function holdPage({ id }: Invitation) {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get(`*/api/gatherings/${id}`, async () => {
      await released
    }),
  )
  return release
}

function recordInvites(status = 201) {
  const sent: string[] = []
  server.use(
    http.post('*/api/gatherings/:id/invitations', async ({ params, request }) => {
      const { memberIds } = (await request.json()) as { memberIds: number[] }
      sent.push(`${String(params.id)}: ${memberIds.join()}`)
      return status === 201 ? HttpResponse.json({ count: memberIds.length }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return sent
}

function holdInvites({ id }: Invitation, status: number) {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  const sent = recordInvites()
  server.use(
    http.post(`*/api/gatherings/${id}/invitations`, async () => {
      sent.push(String(id))
      await released
      return status === 201 ? HttpResponse.json({ count: 1 }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return { sent, release }
}

const nameOf = ({ id }: Invitation) => `Gathering ${id}`
const checkOf = (invitation: Invitation) => screen.findByText(new RegExp(`invitation to ${nameOf(invitation)}`))
const sendButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Send invitation' })
const backButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Back to the choice' })
const failure = 'The invitations were not sent. Try again.'

const addressOf = ({ id }: Invitation) => `/gatherings/${id}/invite`
const memberOf = (invitation: Invitation, first: Invitation) => (invitation === first ? ada : ben)

function historyOf(first: Invitation, second: Invitation) {
  const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
  for (const invitation of [first, second]) {
    const invite = { ticked: [String(memberOf(invitation, first).id)], search: '', view: 'all' as const }
    history.push(addressOf(invitation), { invite })
    history.push(`${addressOf(invitation)}?step=check`, { invite, checkFromChoice: true })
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
const jumps = ['back', 'forward'].flatMap((direction) =>
  steps.flatMap((fromStep) =>
    steps.map((toStep) => ({ direction, fromStep, toStep, from: direction === 'back' ? concert : rehearsal, to: direction === 'back' ? rehearsal : concert })),
  ),
)

describe('jump in the history between two invitations', () => {
  it.each(jumps)('offers no step until the other page has loaded: $direction from $fromStep to $toStep', async ({ from, to, fromStep, toStep }) => {
    const start = entryOf(from, fromStep, rehearsal)
    const router = openAt(historyOf(rehearsal, concert), start)
    const sent = recordInvites()
    expect(await chosenIn(fromStep)).toEqual([memberOf(from, rehearsal)])

    const release = holdPage(to)
    act(() => router.history.go(entryOf(to, toStep, rehearsal) - start))
    await waitFor(() => expect(router.state.location.pathname).toBe(addressOf(to)))
    const keepsCheck = fromStep === 'check'
    expect(screen.queryAllByText(new RegExp(memberOf(from, rehearsal).firstName))).toHaveLength(keepsCheck ? 1 : 0)
    expect(screen.queryAllByText(new RegExp(memberOf(to, rehearsal).firstName))).toEqual([])
    expect(screen.queryAllByRole<HTMLButtonElement>('button', { name: 'Send invitation' }).map(({ disabled }) => disabled)).toEqual(keepsCheck ? [true] : [])
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
    expect(screen.queryAllByRole('checkbox')).toEqual([])

    release()
    if (toStep === 'check') await checkOf(to)
    expect(await chosenIn(toStep)).toEqual([memberOf(to, rehearsal)])
    if (toStep === 'choice') await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(sent).toEqual([`${to.id}: ${memberOf(to, rehearsal).id}`]))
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
})

async function sendAndJumpAway(status = 201) {
  const router = openAt(historyOf(rehearsal, concert), entryOf(rehearsal, 'check', rehearsal))
  const held = holdInvites(rehearsal, status)
  await checkOf(rehearsal)
  await userEvent.click(sendButton())
  await waitFor(() => expect(held.sent).toHaveLength(1))
  act(() => router.history.go(2))
  await checkOf(concert)
  return { router, ...held }
}

async function sendAndGoBackToChoice() {
  const router = openAt(historyOf(rehearsal, concert), entryOf(rehearsal, 'check', rehearsal))
  const { sent, release } = holdInvites(rehearsal, 500)
  await checkOf(rehearsal)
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
  it('sends once and opens the next page after a jump away and back', async () => {
    const { router, sent, release } = await sendAndJumpAway()
    act(() => router.history.go(-2))
    await checkOf(rehearsal)
    expect(isLocked(sendButton())).toBe(true)
    await userEvent.click(sendButton())
    release()
    await screen.findByText('One member invited.')
    expect(router.state.location.pathname).toBe(`/gatherings/${rehearsal.id}`)
    expect(sent).toHaveLength(1)
  })

  it('leaves the other gathering free to send', async () => {
    const { router, sent, release } = await sendAndJumpAway()
    expect(sendButton().disabled).toBe(false)
    await userEvent.click(sendButton())
    await waitFor(() => expect(sent).toEqual([String(rehearsal.id), `${concert.id}: ${ben.id}`]))
    await screen.findByRole('heading', { level: 1, name: nameOf(concert) })
    release()
    await screen.findByRole('heading', { level: 1, name: nameOf(rehearsal) })
    await waitFor(() => expect(router.state).toMatchObject({ status: 'idle', location: { pathname: `/gatherings/${rehearsal.id}` } }))
  })

  it('shows its failure after the ticks changed while it ran', async () => {
    const { release } = await sendAndGoBackToChoice()
    await press(/Ben/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(rehearsal)
    release()
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Send 2 invitations' }))).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it('shows its failure after the only member was exchanged while it ran', async () => {
    const { release } = await sendAndGoBackToChoice()
    await press(/Ada/, /Ben/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(rehearsal)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it('shows no failure with a selection begun anew while it ran', async () => {
    const { router, release } = await sendAndGoBackToChoice()
    await press(/Ada/)
    act(() => router.history.push('/gatherings'))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /Ada/ })).toBeNull())
    act(() => router.history.push(addressOf(rehearsal)))
    await screen.findByRole('checkbox', { name: /Ada/, checked: false })
    await press(/Ada/, /Ben/, /Ada/)
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await checkOf(rehearsal)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeNull()
  })

  it('shows its failure after a jump away and back', async () => {
    const { router, release } = await sendAndJumpAway(500)
    act(() => router.history.go(-2))
    await checkOf(rehearsal)
    release()
    await waitFor(() => expect(isLocked(sendButton())).toBe(false))
    expect(screen.queryByText(failure)).toBeTruthy()
  })

  it('shows a failure that arrived while the other gathering was open only on its own page', async () => {
    const { router, release } = await sendAndJumpAway(500)
    release()
    await waitFor(() => expect(Object.values(useActions.getState()).some((action) => action.failure)).toBe(true))
    expect(screen.queryByText(failure)).toBeNull()
    expect(sendButton().disabled).toBe(false)
    act(() => router.history.go(-2))
    await checkOf(rehearsal)
    expect(screen.getByText(failure)).toBeTruthy()
    expect(sendButton().disabled).toBe(false)
  })
})

describe('step "Check" that is being left', () => {
  it('stays without working buttons until the next page shows and works again after a return', async () => {
    const router = openAt(historyOf(rehearsal, concert), entryOf(rehearsal, 'check', rehearsal))
    await checkOf(rehearsal)
    const release = holdPage(concert)
    act(() => router.history.go(1))
    await waitFor(() => expect(router.state.location.pathname).toBe(addressOf(concert)))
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
    const { router, sent, release } = await sendAndJumpAway()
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
