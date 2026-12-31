// @vitest-environment jsdom
import type { StaticDataRouteOption } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { getGetGatheringQueryKey } from '@/api/generated/api'
import type { Gathering, GatheringInput, LineUpEntry, Member, OverviewRow, Project } from '@/api/generated/model'
import { destinations } from '@/app/destinations'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { confirmQuestion, renderApp, silenceProvokedErrors } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { recordRequests, setupApiServer } from '@/testing/server'

const server = setupApiServer()

const notLoading = 'The page is not loading right now'
const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const clara: Member = { ...ada, id: 100, firstName: 'Clara', lastName: 'Schumann', mail: 'clara@example.org' }
const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2099-03-12' },
  end: { date: '2099-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const concert: Gathering = { ...weekend, id: 6, title: 'Concert', projectIds: [7], projects: [{ id: 7, name: 'Passion 2028' }] }
const passion: Project = { id: 7, name: 'Passion 2028', description: null, gatheringCount: 1, past: false, firstDay: '2099-03-12', lastDay: '2099-03-14' }
const claraInPassion: LineUpEntry = {
  memberId: 100,
  firstName: 'Clara',
  lastName: 'Schumann',
  active: true,
  asked: false,
  link: null,
  gatherings: [],
  declines: [],
  notifiable: false,
  remindable: false,
}
const claraAtWeekend: OverviewRow = {
  invitationId: 40,
  firstName: 'Clara',
  lastName: 'Schumann',
  status: 'pending',
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: true,
  notifiable: false,
}
const totals = { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
const answers: Record<string, unknown> = {
  session: ada,
  'legal-links': {},
  members: [ada, clara],
  organizers: [1],
  sections: [{ id: 3, name: 'Alto' }],
  settings: { settings: [], mailPasswordSet: true },
  projects: [],
  gatherings: { upcoming: [], past: [], projects: [] },
  'gatherings/5': weekend,
  'gatherings/6': concert,
  'gatherings/:id/invitations': [],
  'gatherings/:id/counts': { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 },
  'gatherings/:id/line-up': [],
  'gatherings/:id/overview': { rows: [claraAtWeekend], totals, sections: [], cancellationMails: 0, leftToInvite: 0 },
  'projects/7': passion,
  'projects/7/gatherings': { upcoming: [{ gathering: concert, counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }, otherProjects: [] }], pastAndCancelled: [] },
  'projects/7/asked': [],
  'projects/7/shortlist': [],
  'projects/7/line-up': [],
  'projects/7/line-up/100': claraInPassion,
}

function serve(...handlers: Parameters<typeof server.use>) {
  server.use(...handlers, ...Object.entries(answers).map(([path, answer]) => http.get(`*/api/${path}`, () => HttpResponse.json(answer as object))))
}

function failing(path: string) {
  return http.get(`*/api/${path}`, () => new HttpResponse(null, { status: 500 }))
}

type RouteOfRouter = { id: string; to: string; children?: unknown; options: { staticData?: StaticDataRouteOption } }

const gatherings = ['Gatherings', '/gatherings']
const settings = ['Settings', '/settings']
const sections = ['Sections', '/settings/sections']

const trails = [
  ['/gatherings/new', [gatherings, ['Create gathering', null]]],
  ['/gatherings/5', [gatherings, ['Rehearsal weekend', null]]],
  ['/gatherings/6', [gatherings, ['Concert', null]]],
  ['/gatherings/5/edit', [gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Edit', null]]],
  ['/gatherings/5/invite', [gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Invite members', null]]],
  ['/gatherings/6/line-up', [gatherings, ['Concert', '/gatherings/6'], ['Line-up', null]]],
  ['/gatherings/5/invitations/40', [gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Invitation of Clara Schumann', null]]],
  ['/projects/new', [gatherings, ['Create project', null]]],
  ['/projects/7', [gatherings, ['Passion 2028', null]]],
  ['/projects/7/edit', [gatherings, ['Passion 2028', '/projects/7'], ['Edit', null]]],
  ['/projects/7/invite', [gatherings, ['Passion 2028', '/projects/7'], ['Invite members', null]]],
  ['/projects/7/line-up', [gatherings, ['Passion 2028', '/projects/7'], ['Line-up', null]]],
  ['/projects/7/shortlist', [gatherings, ['Passion 2028', '/projects/7'], ['Shortlist members', null]]],
  ['/projects/7/members/100', [gatherings, ['Passion 2028', '/projects/7'], ['Clara Schumann', null]]],
  ['/members/new', [['Members', '/members'], ['Add member', null]]],
  ['/members/100', [['Members', '/members'], ['Clara Schumann', null]]],
  ['/settings/ensemble', [settings, ['Ensemble', null]]],
  ['/settings/contact', [settings, ['Contact', null]]],
  ['/settings/legal', [settings, ['Legal', null]]],
  ['/settings/localization', [settings, ['Language and time', null]]],
  ['/settings/retention', [settings, ['Retention periods', null]]],
  ['/settings/sections', [settings, ['Sections', null]]],
  ['/settings/sections/new', [settings, sections, ['Add section', null]]],
  ['/settings/sections/3', [settings, sections, ['Alto', null]]],
] as const

describe('steps of a page', () => {
  it.each(trails)('lead from the destination to %s', async (path, steps) => {
    serve()
    const { router } = renderApp(path)
    await screen.findByRole('heading', { level: 1 })
    expect(router.state.location.pathname).toBe(path)
    await waitFor(() => expect(breadcrumbs()).toEqual(steps))
  })

  it('are complete when the address is typed with other capitals', async () => {
    serve()
    renderApp('/Settings/Contact')
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(breadcrumbs()).toEqual([settings, ['Contact', null]]))
  })

  it('are stated by every page of the organizer area that is no destination', () => {
    serve()
    const { router } = renderApp('/members')
    const pages = (Object.values(router.routesById) as RouteOfRouter[]).filter((route) => route.id.startsWith('/_organizer/') && !route.children)
    expect(pages.length).toBeGreaterThan(destinations.length)
    const lastSteps = pages.map((route) => route.options.staticData?.steps?.at(-1)?.to ?? 'no steps')
    const expected = pages.map((route) => (destinations.some(({ to }) => to === route.to) ? 'no steps' : route.to))
    expect(lastSteps).toEqual(expected)
  })

  it.each(['/gatherings', '/members', '/settings', '/no/such/page', '/gatherings/5/no-such-page', '/members/100/no-such-page', '/invitation'])(
    'are missing on %s',
    async (path) => {
      serve(http.get('*/api/invitation', () => new HttpResponse(null, { status: 404 })))
      renderApp(path)
      await screen.findByRole('main')
      expect(screen.queryByRole('navigation', { name: 'Parent pages' })).toBeNull()
    },
  )

  it('show the new title of a gathering after it was saved', async () => {
    let title = 'Rehearsal weekend'
    serve(
      http.get('*/api/gatherings/5', () => HttpResponse.json({ ...weekend, title })),
      http.put('*/api/gatherings/5', async ({ request }) => {
        title = ((await request.json()) as GatheringInput).title
        return HttpResponse.json({ ...weekend, title })
      }),
    )
    renderApp('/gatherings/5/edit')
    const field = await screen.findByRole('combobox', { name: 'Title' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Retreat')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(breadcrumbs()).toEqual([gatherings, ['Retreat', null]]))
  })
})

describe('breadcrumbs of a deleted gathering', () => {
  it('do not ask for it again', async () => {
    serve(http.delete('*/api/gatherings/5', () => new HttpResponse(null, { status: 204 })))
    renderApp('/gatherings/5')
    await screen.findByRole('button', { name: 'Delete gathering' })
    const requests = recordRequests(server)
    await confirmQuestion('Delete gathering')
    await screen.findByText('Rehearsal weekend was deleted.')
    expect(breadcrumbs()).toEqual([])
    expect(requests.filter((request) => request.includes('/gatherings/5'))).toEqual([expect.stringMatching(/^DELETE/)])
  })
})

describe('breadcrumbs while a page loads', () => {
  it('leave out the gathering until its name is known', async () => {
    const gathering = heldRequest('*/api/gatherings/5')
    serve(gathering.handler)
    const { router } = renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    act(() => void router.navigate({ to: '/gatherings/$gatheringId/edit', params: { gatheringId: '5' } }))
    await gathering.asked()
    expect(screen.getByRole('heading', { level: 1, name: 'Members' })).toBeTruthy()
    expect(breadcrumbs()).toEqual([gatherings])
    gathering.answer(HttpResponse.json(weekend))
    await waitFor(() => expect(breadcrumbs()).toEqual([gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Edit', null]]))
  })

  it('link the project whose name is known and nothing after it', async () => {
    const entry = heldRequest('*/api/projects/7/line-up/100')
    serve(entry.handler)
    const { router } = renderApp('/projects/7')
    await screen.findByRole('heading', { level: 1, name: 'Passion 2028' })
    act(() => void router.navigate({ to: '/projects/$projectId/members/$memberId', params: { projectId: '7', memberId: '100' } }))
    await entry.asked()
    expect(breadcrumbs()).toEqual([gatherings, ['Passion 2028', '/projects/7']])
    entry.answer(HttpResponse.json(claraInPassion))
    await waitFor(() => expect(breadcrumbs()).toEqual([gatherings, ['Passion 2028', '/projects/7'], ['Clara Schumann', null]]))
  })
})

describe('breadcrumbs of a page that does not load', () => {
  it('leave out the name of a gathering that fails', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(failing('gatherings/5'))
    renderApp('/gatherings/5/edit')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    expect(breadcrumbs()).toEqual([gatherings])
  })

  it('link the gathering of an invitation that fails and are complete after "Try again"', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(failing('gatherings/:id/overview'))
    renderApp('/gatherings/5/invitations/40')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await waitFor(() => expect(breadcrumbs()).toEqual([gatherings, ['Rehearsal weekend', '/gatherings/5']]))
    serve()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(breadcrumbs()).toEqual([gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Invitation of Clara Schumann', null]]))
  })

  it('keep all steps above a form that keeps its entries when the shown page fails to load again', async () => {
    serve()
    const { queryClient } = renderApp('/gatherings/5/edit')
    const title = await screen.findByRole<HTMLInputElement>('combobox', { name: 'Title' })
    await userEvent.type(title, ' in May')
    server.use(failing('gatherings/5'))
    await act(() => queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(5) }))
    expect(queryClient.getQueryState(getGetGatheringQueryKey(5))?.status).toBe('error')
    expect(title.isConnected).toBe(true)
    expect(title.value).toBe('Rehearsal weekend in May')
    expect(breadcrumbs()).toEqual([gatherings, ['Rehearsal weekend', '/gatherings/5'], ['Edit', null]])
  })

  it('show only the destination when a later check of the session fails', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve()
    const { router, queryClient } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    server.use(failing('session'))
    await act(() => queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' }))
    act(() => void router.navigate({ to: '/members/$memberId', params: { memberId: '100' } }))
    await screen.findByRole('heading', { level: 1, name: notLoading })
    expect(breadcrumbs()).toEqual([['Members', '/members']])
  })
})
