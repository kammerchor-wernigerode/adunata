// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type RequestHandler } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListOrganizersMockHandler, getListSectionsMockHandler } from '@/api/generated/api.msw'
import type { Gathering, GatheringList, ListedProject, Member } from '@/api/generated/model'
import { failure } from '@/testing/answers'
import { focusedHeading, loadingRegion, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer()

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const march: Gathering = {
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
const sommer: ListedProject = { id: 7, name: 'Sommer', gatheringCount: 0, past: false, activeLineUpCount: 0 }
const nothing: GatheringList = { upcoming: [], past: [], projects: [] }
const oneGathering: GatheringList = { ...nothing, upcoming: [{ gathering: march, counts: { accepted: 1, tentative: 0, declined: 0, pending: 0, notified: 1 } }] }
const oneProject: GatheringList = { ...nothing, projects: [sommer] }

const skeletons = () => document.querySelectorAll('[data-slot="skeleton-frame"]')
const skeletonParts = () => [...document.querySelectorAll('[data-slot="skeleton-frame"] [data-part]')].map((part) => part.getAttribute('data-part'))
const alerts = () => screen.getAllByRole('alert').map((region) => region.textContent).filter(Boolean)
const projectsRemembered = () => (JSON.parse(localStorage.getItem('adunata.skeleton-shape')!) as { projects: boolean }).projects

async function memberList(...first: RequestHandler[]) {
  server.use(...first, getLegalLinksMockHandler({}), getCurrentSessionMockHandler(ada), getListMembersMockHandler([ada]), getListOrganizersMockHandler([]), getListSectionsMockHandler([]), getListGatheringsMockHandler(oneGathering))
  const rendered = renderApp('/members')
  await screen.findByRole('heading', { level: 1, name: 'Members' })
  const clock = stopClock()
  return { ...rendered, clock }
}

async function waitingList() {
  const list = heldRequest('*/api/gatherings')
  const rendered = await memberList(list.handler)
  act(() => void rendered.router.navigate({ to: '/gatherings' }))
  await list.asked()
  await rendered.clock.pass(1000)
  await waitFor(() => expect(skeletons()).toHaveLength(1))
  return { ...rendered, answer: list.answer }
}

afterEach(() => localStorage.clear())

describe('gathering list that loads', () => {
  it('has its title and both actions above the skeleton', async () => {
    const { container } = await waitingList()
    expect(screen.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Create project' }).getAttribute('href')).toBe('/projects/new')
    expect(screen.getByRole('link', { name: 'Create gathering' }).getAttribute('href')).toBe('/gatherings/new')
    expect(loadingRegion().textContent).toBe('Part of the page is still loading.')
    expect(await violations(container)).toEqual([])
  })

  it('offers to create a gathering only in the card once the answer holds nothing', async () => {
    const { answer, clock } = await waitingList()
    answer(HttpResponse.json(nothing))
    await clock.pass(500)
    const card = await screen.findByRole('region', { name: 'No gatherings yet' })
    expect(screen.getByRole('link', { name: 'Create project' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: 'Create gathering' })).toEqual([within(card).getByRole('link', { name: 'Create gathering' })])
  })

  it('names the list for a screen reader when it fails and keeps the title and the actions', async () => {
    const { answer, clock } = await waitingList()
    answer(failure())
    await clock.pass(500)
    await screen.findByRole('button', { name: 'Try again' })
    expect(alerts()).toEqual(['Gatherings: The server did not answer. Try again in a moment.'])
    expect(screen.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Create project' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Create gathering' })).toBeTruthy()
    server.use(getListGatheringsMockHandler(oneGathering))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Rehearsal weekend' })).toBeTruthy()
    await waitFor(() => expect(focusedHeading()).toBe('H1 Gatherings'))
  })
})

describe('skeleton of the gathering list', () => {
  it('has no choice of the order on a device that knows no projects', async () => {
    await waitingList()
    expect(skeletonParts()).toEqual(['section-heading', 'card'])
  })

  it('has the choice of the order in the session after a list with a project', async () => {
    const first = await memberList(getListGatheringsMockHandler(oneProject))
    act(() => void first.router.navigate({ to: '/gatherings' }))
    await screen.findByRole('radiogroup')
    first.unmount()
    await waitingList()
    expect(skeletonParts()).toEqual(['order', 'section-heading', 'project', 'card'])
  })

  it('has no line of a project when the gatherings are in order by date', async () => {
    localStorage.setItem('adunata.skeleton-shape', '{"sections":0,"projects":true,"lineUp":0}')
    localStorage.setItem('adunata.gathering-order', 'date')
    await waitingList()
    expect(skeletonParts()).toEqual(['order', 'section-heading', 'card'])
  })

  it('has no choice of the order any more after the last project is gone', async () => {
    localStorage.setItem('adunata.skeleton-shape', '{"sections":0,"projects":true,"lineUp":0}')
    const { router, unmount } = await memberList()
    act(() => void router.navigate({ to: '/gatherings' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    await waitFor(() => expect(projectsRemembered()).toBe(false))
    unmount()
    await waitingList()
    expect(skeletonParts()).toEqual(['section-heading', 'card'])
  })
})
