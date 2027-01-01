// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type RequestHandler } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { getGetGatheringQueryKey, getListProjectsQueryKey, getListProjectsQueryOptions } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListOrganizersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, ListedProject, Member } from '@/api/generated/model'
import { failure, gone } from '@/testing/answers'
import { focusedHeading, loadingRegion, renderApp } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { setupApiServer } from '@/testing/server'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer()

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const sommer: ListedProject = { id: 7, name: 'Sommer', gatheringCount: 0, past: false, activeLineUpCount: 0 }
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
const timed: Gathering = {
  ...weekend,
  start: { dateTime: '2027-03-12T19:00:00+01:00', timeZone: 'Europe/Berlin' },
  end: { dateTime: '2027-03-12T21:00:00+01:00', timeZone: 'Europe/Berlin' },
}
const settings = { settings: [{ key: 'localization.time-zone' as const, value: 'Europe/Berlin', source: 'default' as const }], mailPasswordSet: true }

const skeletons = () => document.querySelectorAll('[data-slot="skeleton-frame"]')
const skeletonPart = (name: string) => document.querySelector(`[data-slot="skeleton-frame"] [data-part="${name}"]`)
const fields = () => document.querySelectorAll('main input, main textarea')
const title = () => screen.findByLabelText<HTMLInputElement>('Title')

afterEach(() => localStorage.clear())

async function pressed(to: '/gatherings/new' | '/gatherings/$gatheringId/edit', ...first: RequestHandler[]) {
  server.use(
    ...first,
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListMembersMockHandler([ada]),
    getListOrganizersMockHandler([]),
    getListSectionsMockHandler([]),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getListLineUpMockHandler([]),
    getListProjectsMockHandler([sommer]),
    getGetGatheringMockHandler(weekend),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getReadSettingsMockHandler(settings),
  )
  const rendered = renderApp('/members')
  await screen.findByRole('heading', { level: 1, name: 'Members' })
  const clock = stopClock()
  const open = () => act(() => void rendered.router.navigate({ to, params: { gatheringId: '5' } }))
  return { ...rendered, clock, open }
}

describe('form of a new gathering that loads', () => {
  it('has its title, no field and the focus on a heading that stays', async () => {
    const projects = heldRequest('*/api/projects')
    const { clock, open } = await pressed('/gatherings/new', projects.handler)
    open()
    await projects.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    const heading = screen.getByRole('heading', { level: 1, name: 'Create gathering' })
    expect(fields()).toHaveLength(0)
    expect(document.title).toMatch(/^Create gathering · /)
    expect(document.activeElement).toBe(heading)
    expect(loadingRegion().textContent).toBe('Part of the page is still loading.')
    projects.answer(HttpResponse.json([sommer]))
    await clock.pass(500)
    await title()
    expect(screen.getByRole('heading', { level: 1, name: 'Create gathering' })).toBe(heading)
    expect(document.activeElement).toBe(heading)
    expect(loadingRegion().textContent).toBe('Everything is loaded.')
  })

  it('waits for the new answer although an older list of projects is there', async () => {
    const projects = heldRequest('*/api/projects')
    const { clock, open, queryClient } = await pressed('/gatherings/new', projects.handler)
    queryClient.setQueryData(getListProjectsQueryKey(), { status: 200, data: [], headers: new Headers() }, { updatedAt: 1 })
    open()
    await projects.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    expect(fields()).toHaveLength(0)
    projects.answer(HttpResponse.json([sommer]))
    await clock.pass(500)
    expect(await screen.findByRole('checkbox', { name: 'Sommer' })).toBeTruthy()
  })

  it('has no warning about the last state above the skeleton after an earlier reload of the projects failed', async () => {
    const projects = heldRequest('*/api/projects')
    const { clock, open, queryClient } = await pressed('/gatherings/new', getListProjectsMockHandler([sommer]))
    await queryClient.fetchQuery(getListProjectsQueryOptions())
    server.use(http.get('*/api/projects', () => failure()))
    await queryClient.refetchQueries({ queryKey: getListProjectsQueryKey(), type: 'all' })
    expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', data: { status: 200 } })
    server.use(projects.handler)
    open()
    await projects.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    expect(screen.queryAllByText(/You see the last state/)).toEqual([])
    projects.answer(HttpResponse.json([sommer]))
    await clock.pass(500)
    await title()
  })

  it.each([
    { failing: 'status 500 and no older list', known: undefined, answer: failure },
    { failing: 'status 500 and an older list', known: [sommer], answer: failure },
    { failing: 'status 404', known: undefined, answer: gone },
  ])('gives way to the error page, whose heading takes the focus, when the projects fail after the skeleton with $failing', async ({ known, answer }) => {
    const projects = heldRequest('*/api/projects')
    const { clock, open, queryClient } = await pressed('/gatherings/new', projects.handler)
    if (known) queryClient.setQueryData(getListProjectsQueryKey(), { status: 200, data: known, headers: new Headers() }, { updatedAt: 1 })
    open()
    await projects.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletons()).toHaveLength(1))
    projects.answer(answer())
    await clock.pass(500)
    await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    await waitFor(() => expect(focusedHeading()).toBe('H1 The page is not loading right now'))
    expect(skeletons()).toHaveLength(0)
    expect(fields()).toHaveLength(0)
    server.use(getListProjectsMockHandler([sommer]))
    screen.getByRole('button', { name: 'Try again' }).click()
    expect(await screen.findByRole('checkbox', { name: 'Sommer' })).toBeTruthy()
  })

  it('keeps the input and brings no skeleton back when the projects load again', async () => {
    const { open, clock, queryClient } = await pressed('/gatherings/new')
    open()
    await userEvent.setup({ delay: null }).type(await title(), 'Probe')
    const again = heldRequest('*/api/projects')
    server.use(again.handler)
    act(() => void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() }))
    await again.asked()
    await clock.pass(1000)
    expect(skeletons()).toHaveLength(0)
    expect((await title()).value).toBe('Probe')
    again.answer(HttpResponse.json([sommer]))
  })
})

describe('skeleton of the form of a gathering', () => {
  it.each([true, false])('has the group of the projects only when the device knows projects: %s', async (projects) => {
    localStorage.setItem('adunata.skeleton-shape', JSON.stringify({ sections: 0, projects, lineUp: 0 }))
    const list = heldRequest('*/api/projects')
    const { clock, open } = await pressed('/gatherings/new', list.handler)
    open()
    await list.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletonPart('title')).toBeTruthy())
    expect(skeletonPart('projects') !== null).toBe(projects)
  })

  it('has the group of the projects for a gathering in a project on a device that knows none', async () => {
    const zone = heldRequest('*/api/settings')
    const { clock, open } = await pressed('/gatherings/$gatheringId/edit', zone.handler, getGetGatheringMockHandler({ ...timed, projectIds: [7], projects: [{ id: 7, name: 'Sommer' }] }))
    open()
    await zone.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletonPart('title')).toBeTruthy())
    expect(skeletonPart('projects')).toBeTruthy()
  })
})

describe('form of a stored gathering that loads', () => {
  it('is a skeleton as a whole until the gathering and the projects are there', async () => {
    const gathering = heldRequest('*/api/gatherings/5')
    const projects = heldRequest('*/api/projects')
    const { clock, open, queryClient } = await pressed('/gatherings/$gatheringId/edit', gathering.handler, projects.handler)
    open()
    await gathering.asked()
    await clock.pass(2000)
    await waitFor(() => expect(skeletonPart('page-title')).toBeTruthy())
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    gathering.answer(HttpResponse.json(weekend))
    await waitFor(() => expect(queryClient.getQueryData(getGetGatheringQueryKey(5))).toBeDefined())
    await clock.pass(500)
    expect(skeletonPart('page-title')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    projects.answer(HttpResponse.json([sommer]))
    await clock.pass(500)
    expect((await title()).value).toBe('Rehearsal weekend')
    await waitFor(() => expect(focusedHeading()).toBe('H1 Edit Rehearsal weekend'))
  })

  it('has its title above the skeleton of the form until the time zone of a gathering with times is there', async () => {
    const zone = heldRequest('*/api/settings')
    const { clock, open } = await pressed('/gatherings/$gatheringId/edit', zone.handler, getGetGatheringMockHandler(timed))
    open()
    await zone.asked()
    await clock.pass(1000)
    await waitFor(() => expect(skeletonPart('title')).toBeTruthy())
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Rehearsal weekend' })).toBeTruthy()
    expect(skeletonPart('page-title')).toBeNull()
    expect(fields()).toHaveLength(0)
    zone.answer(HttpResponse.json(settings))
    await clock.pass(500)
    await title()
    expect(screen.getByRole('checkbox', { name: 'Start or end in another time zone' })).toBeTruthy()
  })

  it('has its times without the choice of another time zone when the time zone fails', async () => {
    const zone = heldRequest('*/api/settings')
    const { open } = await pressed('/gatherings/$gatheringId/edit', zone.handler, getGetGatheringMockHandler(timed))
    open()
    await zone.asked()
    zone.answer(failure())
    await title()
    expect(screen.getByLabelText<HTMLInputElement>('Start (optional)').value).toBe('19:00')
    expect(screen.queryByRole('checkbox', { name: 'Start or end in another time zone' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('does not wait for the time zone when the gathering has no times', async () => {
    const zone = heldRequest('*/api/settings')
    const { open } = await pressed('/gatherings/$gatheringId/edit', zone.handler)
    open()
    await zone.asked()
    expect((await title()).value).toBe('Rehearsal weekend')
    expect(skeletons()).toHaveLength(0)
    zone.answer(HttpResponse.json(settings))
  })
})
