// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createMemoryHistory, type RouterHistory } from '@tanstack/react-router'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { rememberedPage, rememberPage } from '@/access/pageAfterSignIn'
import { getListGatheringsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getLegalLinksMockHandler,
  getListAskedMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, ListedProject } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))

const sommer: ListedProject = { id: 7, name: 'Sommer', description: null, firstDay: '2099-12-05', lastDay: '2099-12-05', gatheringCount: 1, past: false, activeLineUpCount: 0 }
const winter: ListedProject = { ...sommer, id: 8, name: 'Winter' }

const probe: Gathering = {
  id: 1,
  title: 'Probe',
  places: ['Wernigerode'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2099-12-05' },
  end: { date: '2099-12-05' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [7],
  projects: [{ id: 7, name: 'Sommer' }],
}
const running: Gathering = { ...probe, id: 2, title: 'Running', begun: true }
const cancelled: Gathering = { ...probe, id: 3, title: 'Cancelled', cancelled: true }
const ended: Gathering = { ...probe, id: 4, title: 'Ended', start: { date: '2025-10-01' }, end: { date: '2025-10-01' }, begun: true, ended: true }
const cancelledAndEnded: Gathering = { ...ended, id: 5, title: 'Cancelled and ended', cancelled: true }

const counts = pendingInvitations(3)
const savedNotice = 'Generalprobe, Sat, December 5, 2099 saved.'

beforeEach(() => {
  localStorage.clear()
})

function serve({ upcoming = [probe], past = [], projects = [sommer, winter] }: { upcoming?: Gathering[]; past?: Gathering[]; projects?: ListedProject[] } = {}) {
  let gatherings = [...upcoming, ...past]
  let stored = [...projects]
  const isPast = ({ id }: Gathering) => past.some((gathering) => gathering.id === id)
  const inProject = (id: unknown) => gatherings.filter(({ projectIds }) => projectIds.includes(Number(id))).map((gathering) => ({ gathering, counts, otherProjects: [] }))
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringCountsMockHandler(counts),
    getListAskedMockHandler([]),
    getListShortlistMockHandler([]),
    getListInvitationsMockHandler([]),
    getListLineUpAtMockHandler([]),
    getListLineUpMockHandler([]),
    getListMembersMockHandler([]),
    getListSectionsMockHandler([]),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }),
    http.get('*/api/projects', () => HttpResponse.json(stored)),
    http.get('*/api/projects/:id', ({ params }) => {
      const project = stored.find(({ id }) => String(id) === params.id)
      return project ? HttpResponse.json(project) : new HttpResponse(null, { status: 404 })
    }),
    http.get('*/api/projects/:id/gatherings', ({ params }) =>
      HttpResponse.json({
        upcoming: inProject(params.id).filter(({ gathering }) => !gathering.cancelled && !gathering.ended),
        pastAndCancelled: inProject(params.id).filter(({ gathering }) => gathering.cancelled || gathering.ended),
      }),
    ),
    http.get('*/api/gatherings', () =>
      HttpResponse.json({
        upcoming: gatherings.filter((gathering) => !isPast(gathering)).map((gathering) => ({ gathering, counts })),
        past: gatherings.filter(isPast).map((gathering) => ({ gathering, counts })),
        projects: stored,
      }),
    ),
    http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(gatherings.find(({ id }) => String(id) === params.id))),
    http.put('*/api/gatherings/:id', async ({ params, request }) => HttpResponse.json(store(Number(params.id), (await request.json()) as GatheringInput))),
  )

  function store(id: number, { title, projectIds = [] }: GatheringInput) {
    const joined = stored.filter((project) => projectIds.includes(project.id)).map((project) => ({ id: project.id, name: project.name }))
    gatherings = gatherings.map((gathering) => (gathering.id === id ? { ...gathering, title, projectIds, projects: joined } : gathering))
    return gatherings.find((gathering) => gathering.id === id)
  }

  return {
    store,
    deleteGathering: (id: number) => {
      gatherings = gatherings.filter((gathering) => gathering.id !== id)
    },
    addProject: (project: ListedProject) => {
      stored = [...stored, project]
    },
    deleteProject: (id: number) => {
      stored = stored.filter((project) => project.id !== id)
    },
  }
}

function editLinks() {
  return within(screen.getByRole('main'))
    .queryAllByRole('link', { name: /^Edit (?!project)/ })
    .map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')])
}

async function openFromRow(at: string | RouterHistory) {
  const app = renderApp(at)
  await userEvent.click((await screen.findAllByRole('link', { name: 'Edit Probe' }))[0]!)
  await screen.findByRole('heading', { level: 1, name: 'Edit Probe' })
  return app
}

async function rename() {
  const title = await screen.findByLabelText('Title')
  await userEvent.clear(title)
  await userEvent.type(title, 'Generalprobe')
}

function press(name: string) {
  return userEvent.click(screen.getByRole('button', { name }))
}

async function expectFocusedNotice() {
  const alert = (await screen.findByText(savedNotice)).closest('[data-slot="alert"]')!
  expect(alert.textContent).toBe(savedNotice)
  expect(alert.getAttribute('data-variant')).toBe('success')
  await waitFor(() => expect(document.activeElement).toBe(alert))
}

describe('edit action in the rows', () => {
  it('stands in the gathering list by project and by date only at gatherings that can still change', async () => {
    serve({ upcoming: [probe, running, cancelled], past: [ended, cancelledAndEnded] })
    const { container, switchTo } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Current projects' })
    const offered = [
      ['Edit Probe', '/gatherings/1/edit?from=list'],
      ['Edit Running', '/gatherings/2/edit?from=list'],
    ]
    expect(screen.getByRole('link', { name: 'Ended' })).toBeTruthy()
    expect(editLinks()).toEqual(offered)
    await userEvent.click(screen.getByRole('radio', { name: 'By date' }))
    expect(screen.getByRole('link', { name: 'Ended' })).toBeTruthy()
    expect(editLinks()).toEqual(offered)
    expect(await violations(container)).toEqual([])
    switchTo('de')
    expect(screen.getByRole('link', { name: formatMessage([german], 'gathering-edit-title', { title: 'Probe' }) }).getAttribute('aria-label')).toBe('Probe bearbeiten')
  })

  it('stands on the page of a project at every upcoming gathering, also behind "More upcoming gatherings"', async () => {
    const upcoming = [1, 2, 3, 4, 5].map((id) => Object.assign({}, probe, { id, title: `Probe ${id}`, begun: id === 1 }))
    serve({ upcoming: [...upcoming, { ...cancelled, id: 6 }], past: [{ ...ended, id: 7 }] })
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'More upcoming gatherings (2)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Past and cancelled (2)' }))
    expect(screen.getByRole('link', { name: 'Cancelled' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ended' })).toBeTruthy()
    expect(editLinks()).toEqual([1, 2, 3, 4, 5].map((id) => [`Edit Probe ${id}`, `/gatherings/${id}/edit?project=7`]))
  })
})

describe('way back of a form opened from a row', () => {
  it('cancels to the gathering list in its order and stores nothing', async () => {
    serve()
    const requests = recordRequests(server)
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    renderApp(history)
    await userEvent.click(await screen.findByRole('radio', { name: 'By date' }))
    await userEvent.click(screen.getByRole('link', { name: 'Edit Probe' }))
    await rename()
    await press('Cancel')
    expect((await screen.findByRole('radio', { name: 'By date' })).getAttribute('aria-checked')).toBe('true')
    expect(history.location.pathname).toBe('/gatherings')
    expect(screen.getByRole('link', { name: 'Probe' })).toBeTruthy()
    expect(requests.filter((request) => !request.startsWith('GET'))).toEqual([])
  })

  it('saves to the gathering list with the new title while the list loads again', async () => {
    serve()
    await openFromRow('/gatherings')
    await rename()
    const list = heldRequest('*/api/gatherings')
    server.use(list.handler)
    await press('Save')
    await expectFocusedNotice()
    await list.asked()
    expect(screen.getByRole('link', { name: 'Generalprobe' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
    list.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
  })

  it('saves to the gathering list with the new title when the list already loaded again before the save', async () => {
    serve()
    const { queryClient } = await openFromRow('/gatherings')
    await rename()
    const list = heldRequest('*/api/gatherings')
    server.use(list.handler)
    act(() => void queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() }))
    await list.asked()
    await press('Save')
    await expectFocusedNotice()
    expect(screen.getByRole('link', { name: 'Generalprobe' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
  })

  it('saves to the gathering list with the new title when the first answer of the list is from before the save', async () => {
    serve()
    const beforeSave = heldRequest('*/api/gatherings')
    server.use(beforeSave.handler)
    renderApp('/gatherings/1/edit?from=list')
    await rename()
    await beforeSave.asked()
    const afterSave = heldRequest('*/api/gatherings')
    server.use(afterSave.handler)
    const requests = recordRequests(server)
    await press('Save')
    await waitFor(() => expect(requests).toContain('GET /api/gatherings/1'))
    beforeSave.answer(HttpResponse.json({ upcoming: [{ gathering: probe, counts }], past: [], projects: [sommer] }))
    await expectFocusedNotice()
    expect(screen.getByRole('link', { name: 'Generalprobe' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
  })

  it('keeps the gathering in the gathering list by project when it moved into a project that the list does not know yet', async () => {
    const { addProject } = serve({ projects: [sommer] })
    server.use(
      http.post('*/api/gatherings/:id/join-check', () =>
        HttpResponse.json({ invitedCount: 3, projects: [{ id: 8, name: 'Winter', entering: 3, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0, oldLink: false }], leaving: [], confirmation: 'first' }),
      ),
    )
    renderApp('/gatherings')
    const edit = await screen.findByRole('link', { name: 'Edit Probe' })
    addProject(winter)
    server.use(heldRequest('*/api/gatherings').handler)
    await userEvent.click(edit)
    await rename()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Winter' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sommer' }))
    await press('Save')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await expectFocusedNotice()
    expect(screen.getByRole('heading', { level: 3, name: /^Winter.*December 5, 2099/ })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: /^Sommer.*No gatherings yet/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Generalprobe' })).toBeTruthy()
  })

  it('cancels to the gathering list after a reload of the form', async () => {
    serve()
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    const { unmount } = await openFromRow(history)
    unmount()
    const { router } = renderApp(history)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('cancels to the page of the project', async () => {
    serve()
    const { router } = await openFromRow('/projects/7')
    await press('Cancel')
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it.each([
    ['/gatherings', 'Gatherings', '*/api/gatherings'],
    ['/projects/7', 'Sommer', '*/api/projects/7/gatherings'],
  ])('cancels to "%s" without the gathering once the server refused it as deleted', async (view, heading, rows) => {
    const { deleteGathering } = serve({ upcoming: [probe, running] })
    server.use(http.put('*/api/gatherings/:id', () => new HttpResponse(null, { status: 404 })))
    await openFromRow(view)
    deleteGathering(1)
    await press('Save')
    await screen.findByText('This gathering no longer exists.', { exact: false })
    let answer: ((response?: Response) => void) | undefined
    server.use(http.get(rows, () => new Promise<Response | undefined>((resolve) => (answer = resolve))))
    await press('Cancel')
    await waitFor(() => expect(answer).toBeDefined())
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
    answer!()
    await screen.findByRole('heading', { level: 1, name: heading })
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
    expect(screen.getAllByRole('link', { name: 'Running' })).not.toEqual([])
  })

  it('cancels to the page for a missing record once the project is deleted', async () => {
    const { deleteProject } = serve()
    const { router, queryClient } = await openFromRow('/projects/7')
    deleteProject(7)
    await act(() => queryClient.invalidateQueries({ refetchType: 'none' }))
    await press('Cancel')
    expect(await screen.findByText('Perhaps the project was deleted.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7')
  })

  it.each(['Cancel', 'Save'])('leads "%s" to the gathering list once the server refused the project as deleted', async (button) => {
    const { deleteProject, store } = serve()
    server.use(
      http.put('*/api/gatherings/:id', async ({ request }) => {
        const body = (await request.json()) as GatheringInput
        if (body.projectIds?.includes(7)) return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 })
        return HttpResponse.json(store(1, body))
      }),
    )
    const { router } = await openFromRow('/projects/7')
    deleteProject(7)
    await rename()
    await press('Save')
    await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')
    await press(button)
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    if (button === 'Save') await expectFocusedNotice()
  })

  it('names the saved gathering in the gathering list until the organizer leaves the list', async () => {
    serve()
    const { router } = await openFromRow('/gatherings')
    await rename()
    await press('Save')
    await expectFocusedNotice()
    expect(router.state.location.href).toBe('/gatherings')
    await userEvent.click(screen.getAllByRole('link', { name: 'Generalprobe' })[0]!)
    await screen.findByRole('heading', { level: 1, name: 'Generalprobe' })
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(screen.queryByText(savedNotice)).toBeNull()
  })

  it('names the saved gathering on the page of the project without its members', async () => {
    serve()
    const { router } = await openFromRow('/projects/7')
    await rename()
    await press('Save')
    await screen.findByText(savedNotice)
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Generalprobe' })).toBeTruthy()
    await expectFocusedNotice()
    expect(router.state.location.href).toBe('/projects/7')
  })

  it('returns to the page of the project after its tick was removed', async () => {
    serve()
    const { router } = await openFromRow('/projects/7')
    await rename()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sommer' }))
    await press('Save')
    await expectFocusedNotice()
    expect(router.state.location.pathname).toBe('/projects/7')
    expect(screen.queryByRole('link', { name: 'Probe' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Generalprobe' })).toBeNull()
  })

  it('returns to the gathering list after the question about the change mail', async () => {
    const { store } = serve()
    server.use(
      http.put('*/api/gatherings/:id', async ({ request }) => {
        const body = (await request.json()) as GatheringInput
        return body.notifyMembers === undefined ? HttpResponse.json({ count: 3, replaces: false }, { status: 409 }) : HttpResponse.json(store(1, body))
      }),
    )
    const { router } = await openFromRow('/gatherings')
    await rename()
    await press('Save')
    await userEvent.click(await screen.findByRole('button', { name: 'Save without sending' }))
    await expectFocusedNotice()
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('returns to the gathering list from the step "Check the change"', async () => {
    serve()
    server.use(
      http.post('*/api/gatherings/:id/join-check', () =>
        HttpResponse.json({ invitedCount: 3, projects: [{ id: 8, name: 'Winter', entering: 3, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0, oldLink: false }], leaving: [], confirmation: 'first' }),
      ),
    )
    const { router } = await openFromRow('/gatherings')
    await rename()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Winter' }))
    await press('Save')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await expectFocusedNotice()
    expect(router.state.location.pathname).toBe('/gatherings')
  })
})

describe('address of the form', () => {
  it('leads "Cancel" to the gathering list when it names an unknown project', async () => {
    serve()
    const { router } = renderApp('/gatherings/1/edit?project=99')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it.each(['', '?from=elsewhere', '?project=0', '?project=abc'])('with "%s" leads "Cancel" and "Save" to the page of the gathering', async (search) => {
    serve()
    for (const button of ['Cancel', 'Save']) {
      const { router, unmount } = renderApp(`/gatherings/1/edit${search}`)
      await userEvent.click(await screen.findByRole('button', { name: button }))
      await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/1'))
      unmount()
    }
  })

  it('returns to the project when it names both views', async () => {
    serve()
    const { router } = renderApp('/gatherings/1/edit?from=list&project=7')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it('decides the way back anew and keeps the input when the history jumps to another entry of the same form', async () => {
    serve()
    const history = createMemoryHistory({ initialEntries: ['/gatherings/1/edit?from=list', '/gatherings/1/edit?project=7'], initialIndex: 1 })
    const { router } = renderApp(history)
    await rename()
    act(() => history.back())
    await waitFor(() => expect(router.state.resolvedLocation?.href).toBe('/gatherings/1/edit?from=list'))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Generalprobe')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/(gatherings|projects\/7)$/))
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it.each(['?from=list', '?project=7'])('keeps "%s" through a sign-in', async (search) => {
    serve()
    const { router } = renderApp(`/gatherings/1/edit${search}`)
    await screen.findByRole('button', { name: 'Cancel' })
    rememberPage(router, router.state.location)
    expect(rememberedPage(router)).toBe(`/gatherings/1/edit${search}`)
  })
})
