// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse, type RequestHandler } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListGatheringsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListLineUpAtMockHandler,
  getOverviewMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringLineUpMember, OverviewRow } from '@/api/generated/model'
import { failure } from '@/testing/answers'
import { renderApp } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { recordRequests, setupApiServer } from '@/testing/server'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer()

const inProject: Gathering = {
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
  projectIds: [7],
  projects: [{ id: 7, name: 'Sommer' }],
}
const inNoProject: Gathering = { ...inProject, projectIds: [], projects: [] }
const clara: OverviewRow = {
  invitationId: 41,
  firstName: 'Clara',
  lastName: 'Grün',
  status: 'pending',
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: true,
  notifiable: false,
  mail: 'sent',
}
const overview = {
  rows: [clara],
  sections: [],
  cancellationMails: 0,
  leftToInvite: 0,
  totals: { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
}
const inLineUp: GatheringLineUpMember = { invitationId: 41, memberId: 2, firstName: 'Clara', lastName: 'Grün', sectionId: null, active: true, status: 'pending', notified: true, takenOut: false }

const overviewPath = '*/api/gatherings/5/overview'
const lineUpPath = '*/api/gatherings/5/line-up'
const skeletonPart = (name: string) => document.querySelector(`[data-slot="skeleton-frame"] [data-part="${name}"]`)
const skeletons = () => document.querySelectorAll('[data-slot="skeleton-frame"]')
const heading = (name: string) => screen.queryByRole('heading', { level: 2, name })

function open(gathering: Gathering, ...first: RequestHandler[]) {
  server.use(
    ...first,
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringMockHandler(gathering),
    getOverviewMockHandler(overview),
    getListLineUpAtMockHandler([inLineUp]),
    getReadSettingsMockHandler({ settings: [], mailPasswordSet: true }),
  )
  const clock = stopClock()
  return { clock, ...renderApp('/gatherings/5/invitations/41') }
}

describe('page of one invitation that loads', () => {
  it('requests the gathering, the overview and the line-up before any of them answers', async () => {
    const requests = [heldRequest('*/api/gatherings/5'), heldRequest(overviewPath), heldRequest(lineUpPath)]
    open(inProject, ...requests.map(({ handler }) => handler))
    await Promise.all(requests.map(({ asked }) => asked()))
    expect(requests.map(({ count }) => count())).toEqual([1, 1, 1])
  })

  it('shows "This gathering" once a late line-up answers and leaves the focus where it was', async () => {
    const lineUp = heldRequest(lineUpPath)
    const { clock } = open(inProject, lineUp.handler)
    await lineUp.asked()
    await clock.pass(2000)
    const choice = await screen.findByRole('radio', { name: 'Yes' })
    expect(heading('Personal link')).toBeTruthy()
    expect(heading('This gathering')).toBeNull()
    expect(skeletons()).toHaveLength(0)
    act(() => choice.focus())
    lineUp.answer(HttpResponse.json([inLineUp]))
    await waitFor(() => expect(heading('This gathering')).toBeTruthy())
    expect(document.activeElement).toBe(choice)
  })

  it('waits for the line-up of a gathering in no project not even for a second', async () => {
    const lineUp = heldRequest(lineUpPath)
    open(inNoProject, lineUp.handler)
    await lineUp.asked()
    expect(await screen.findByRole('radio', { name: 'Yes' })).toBeTruthy()
  })

  it('says that the page is not loading when the overview fails', async () => {
    open(inProject, http.get(overviewPath, () => failure()))
    expect(await screen.findByRole('heading', { name: 'The page is not loading right now' })).toBeTruthy()
  })
})

describe('skeleton of the page of one invitation', () => {
  it('holds the card of the link on a direct visit, nothing for "This gathering" and asks for no list', async () => {
    const requests = recordRequests(server)
    const held = heldRequest(overviewPath)
    const { clock } = open(inProject, held.handler)
    await held.asked()
    await clock.pass(2000)
    await waitFor(() => expect(skeletonPart('response')).toBeTruthy())
    expect(skeletonPart('link')).toBeTruthy()
    expect(document.querySelectorAll('[data-slot="skeleton-frame"] section')).toHaveLength(2)
    expect(requests).toContain('GET /api/gatherings/5/overview')
    expect(requests).not.toContain('GET /api/gatherings')
  })

  it.each([
    ['is cancelled', { cancelled: true }],
    ['has ended', { begun: true, ended: true }],
  ])('leaves out the card of the link when the list says that the gathering %s', async (_, state) => {
    const gathering = { ...inProject, ...state }
    const held = heldRequest(overviewPath)
    const { clock, queryClient } = open(gathering, held.handler)
    const counts = { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 }
    queryClient.setQueryData(getListGatheringsQueryKey(), { status: 200, data: { upcoming: [{ gathering, counts }], past: [], projects: [] }, headers: new Headers() })
    await held.asked()
    await clock.pass(2000)
    await waitFor(() => expect(skeletonPart('response')).toBeTruthy())
    expect(skeletonPart('link')).toBeNull()
  })
})
