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
import { recordSent } from '@/routes/_organizer/projects/$projectId/invite/-sentInvitations'
import { renderApp } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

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
    description: null,
    firstDay: '2027-03-12',
    lastDay: '2027-03-12',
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
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0 }),
    http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(gathering(Number(params.id)))),
    http.get('*/api/gatherings/:id/invitations', () => HttpResponse.json([])),
    http.get('*/api/projects/:id', ({ params }) =>
      HttpResponse.json({ id: Number(params.id), name: `Project ${String(params.id)}`, description: null, firstDay: null, lastDay: null, gatheringCount: 1, past: false, activeLineUpCount: 0 }),
    ),
    http.get('*/api/projects/:id/gatherings', () => HttpResponse.json({ upcoming: [{ gathering: gathering(31), counts, otherProjects: [] }], pastAndCancelled: [] })),
    http.get('*/api/projects/:id/line-up', () => HttpResponse.json([])),
    http.get('*/api/projects/:id/asked', () => HttpResponse.json([])),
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
    expect(screen.queryByRole('button', { name: 'Send invitation' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
    expect(screen.queryAllByRole('checkbox')).toEqual([])

    release()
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
    await screen.findByText('0 of 2 active members selected', { selector: 'p[tabindex="-1"]' })
    expect(router.history.location.pathname).toBe('/projects/8/invite')
  })
})
