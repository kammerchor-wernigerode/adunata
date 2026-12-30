// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { onlineManager, QueryObserver, type QueryClient } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished } from 'vitest'
import { getGetGatheringCountsQueryKey, getListLineUpQueryKey, getListProjectsQueryKey, getListProjectsQueryOptions } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getGetGatheringCountsMockHandler, getGetGatheringMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler, getListInvitationsMockHandler, getListLineUpMockHandler, getListMembersMockHandler, getListProjectsMockHandler } from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, LineUpMember, ListedProject } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { followDestination, pressWithFocusOnBody, renderApp, violations } from '@/testing/app'
import { chooseToday } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const rehearsal: Gathering = {
  id: 1,
  title: 'Rehearsal weekend',
  places: ['Wernigerode'],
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

function project(id: number, name: string, changes: Partial<ListedProject> = {}): ListedProject {
  return { id, name, description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0, ...changes }
}

/** The current projects "Project 1" to "Project count", in this order. */
function numbered(count: number) {
  return Array.from({ length: count }, (_, index) => project(index + 1, `Project ${index + 1}`))
}

function signedIn(projects: ListedProject[], gathering: Gathering = rehearsal, invited = 0) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListProjectsMockHandler(projects),
    getGetGatheringMockHandler(gathering),
    getGetGatheringCountsMockHandler(pendingInvitations(invited)),
    getListLineUpMockHandler([]),
  )
}

/** Answers each save with the given answer and returns what the form sent. */
function answering(answer: (body: GatheringInput) => Response) {
  const sent: GatheringInput[] = []
  const handle = async ({ request }: { request: Request }) => {
    const body = (await request.json()) as GatheringInput
    sent.push(body)
    return answer(body)
  }
  server.use(http.post('*/api/gatherings', handle), http.put('*/api/gatherings/:id', handle))
  return sent
}

/** Answers each save with the stored gathering, which lies in the projects the form sent. */
function storing() {
  return answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 }))
}

/** Fails the requests of the page of a project, so a test can open it without serving it. */
function failingProjectPage() {
  server.use(http.get('*/api/projects/:id', () => HttpResponse.error()), http.get('*/api/projects/:id/gatherings', () => HttpResponse.error()))
}

/** Fails the first request of the list of projects, which the loader waits for, and holds back the one of `loadProjectsAgain` until the returned answer is called with a list. */
function heldBackProjects() {
  const pending: ((projects: ListedProject[]) => void)[] = []
  server.use(
    http.get('*/api/projects', () => HttpResponse.error(), { once: true }),
    http.get('*/api/projects', async () => HttpResponse.json(await new Promise<ListedProject[]>((resolve) => pending.push(resolve))), { once: true }),
  )
  return pending
}

function loadProjectsAgain(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
}

function heldBackCounts() {
  const pending: ((invited: number) => void)[] = []
  server.use(http.get('*/api/gatherings/:id/counts', async () => HttpResponse.json(pendingInvitations(await new Promise<number>((resolve) => pending.push(resolve)))), { once: true }))
  return pending
}

function heldBackGatherings() {
  const pending: (() => void)[] = []
  server.use(
    http.get('*/api/gatherings', async () => {
      await new Promise<void>((resolve) => pending.push(resolve))
      return HttpResponse.json({ upcoming: [], past: [], projects: [] })
    }),
  )
  return pending
}

function observeProjects(queryClient: QueryClient) {
  onTestFinished(new QueryObserver(queryClient, getListProjectsQueryOptions()).subscribe(() => {}))
}

async function projectsSettled(queryClient: QueryClient) {
  await waitFor(() => expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ fetchStatus: 'idle' }))
  await act(resultRendered)
}

const outsideField = { ignore: 'fieldset p, .sr-only' }

async function fillRequired() {
  await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
  await userEvent.type(screen.getByRole('textbox', { name: 'Places (optional)' }), 'Wernigerode')
  await chooseToday('First day')
  await chooseToday('Last day')
}

function save() {
  return screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
}

function field() {
  return screen.getByRole('group', { name: 'Projects' })
}

/** Each check box of the field with its name, marked when ticked. */
function ticks() {
  return within(field())
    .getAllByRole('checkbox')
    .map((checkbox) => `${checkbox.getAttribute('aria-checked') === 'true' ? '[x]' : '[ ]'} ${document.querySelector(`label[for="${checkbox.id}"]`)?.textContent}`)
}

describe('field of the projects', () => {
  it('is left out without any project', async () => {
    signedIn([])
    renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    expect(screen.queryByRole('group', { name: 'Projects' })).toBeNull()
  })

  it('lists one project unticked before the title', async () => {
    signedIn(numbered(1))
    const { container } = renderApp('/gatherings/new')
    await screen.findByRole('checkbox', { name: 'Project 1' })
    expect(ticks()).toEqual(['[ ] Project 1'])
    expect(field().compareDocumentPosition(screen.getByLabelText('Title')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('projects-field')).toBe('Projekte')
  })

  it.each([
    { count: 5, more: 'More projects (1)' },
    { count: 12, more: 'More projects (8)' },
  ])('shows four of $count projects and the rest behind a trigger', async ({ count, more }) => {
    signedIn(numbered(count))
    renderApp('/gatherings/new')
    await screen.findByRole('checkbox', { name: 'Project 1' })
    expect(ticks()).toEqual(['[ ] Project 1', '[ ] Project 2', '[ ] Project 3', '[ ] Project 4'])
    const trigger = within(field()).getByRole('button', { name: more })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(trigger)
    expect(ticks()).toHaveLength(count)
    expect(deutsch('projects-more', { count: 8 })).toBe('Weitere Projekte (8)')
  })

  it('keeps a ticked project open and lists a past one only when the gathering lies in it', async () => {
    const projects = [...numbered(6), project(7, 'Sommer', { past: true })]
    signedIn(projects, { ...rehearsal, projectIds: [6, 7] })
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Project 6' })
    expect(ticks()).toEqual(['[ ] Project 1', '[ ] Project 2', '[ ] Project 3', '[ ] Project 4', '[x] Project 6', '[x] Sommer'])
    expect(within(field()).getByRole('button', { name: 'More projects (1)' })).toBeTruthy()
  })

  it('leaves out a past project the gathering does not lie in', async () => {
    signedIn([project(7, 'Sommer', { past: true })])
    renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    expect(screen.queryByRole('group', { name: 'Projects' })).toBeNull()
  })

  it('lists a past project the form was opened from, ticked', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    const sent = answering(() => new HttpResponse(null, { status: 500 }))
    renderApp('/gatherings/new?project=7')
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.projectIds).toEqual([7])
  })

  it.each(['999', '1e21'])('ignores the unknown project %s it was opened with', async (unknown) => {
    signedIn([project(1, 'Passion')])
    const sent = answering(() => new HttpResponse(null, { status: 500 }))
    const { router } = renderApp(`/gatherings/new?project=${unknown}`)
    await screen.findByRole('checkbox', { name: 'Passion' })
    expect(ticks()).toEqual(['[ ] Passion'])
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.projectIds).toEqual([])
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('lets a cancelled gathering only leave its projects', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1], cancelled: true })
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium'])
  })

  it('names no invited members for a cancelled gathering that has them', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1], cancelled: true }, 3)
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium'])
  })

  it('ticks the project it was opened from once a failed list loads again', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    server.use(http.get('*/api/projects', () => HttpResponse.error(), { once: true }))
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await screen.findByLabelText('Title')
    loadProjectsAgain(queryClient)
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
  })

  it('keeps what was typed when the list arrives late', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    const pending: (() => void)[] = []
    server.use(
      http.get('*/api/projects', () => HttpResponse.error(), { once: true }),
      http.get(
        '*/api/projects',
        async () => {
          await new Promise<void>((resolve) => pending.push(resolve))
          return HttpResponse.json([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
        },
        { once: true },
      ),
    )
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    for (const answer of pending) answer()
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('offers the projects after "Try again" when their list failed once', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    server.use(http.get('*/api/projects', () => HttpResponse.error(), { once: true }))
    const { container } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    const missing = await screen.findByRole('group', { name: 'Projects' })
    expect(await violations(container)).toEqual([])
    const projects = heldRequest('*/api/projects')
    server.use(projects.handler)
    await userEvent.click(within(missing).getByRole('button', { name: 'Try again' }))
    await projects.asked()
    expect(missing.isConnected).toBe(true)
    projects.answer(HttpResponse.json([project(1, 'Passion'), project(7, 'Sommer')]))
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    await waitFor(() => expect(document.activeElement).toBe(within(screen.getByRole('group', { name: 'Projects' })).getByText('Projects')))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('keeps its checkboxes when a list that shows fails to load again', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    await act(() => queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() }))
    expect(queryClient.getQueryState(getListProjectsQueryKey())?.status).toBe('error')
    await act(resultRendered)
    expect(ticks()).toEqual(['[x] Passion', '[x] Sommer'])
    expect(within(field()).queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it.each([
    { older: 'without a project', list: [] },
    { older: 'that lacks the project', list: [project(1, 'Passion')] },
  ])('keeps the project it was opened from when an older list $older fails to load again', async ({ list }) => {
    signedIn([])
    failingProjectPage()
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    queryClient.setQueryData(getListProjectsQueryOptions().queryKey, { status: 200, data: list, headers: new Headers() }, { updatedAt: 1 })
    await fillRequired()
    expect(queryClient.getQueryState(getListProjectsQueryKey())?.status).toBe('error')
    const retry = within(field()).getByRole('button', { name: 'Try again' })
    await userEvent.click(save())
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeTruthy()
    await waitFor(() => expect(isLocked(save())).toBe(false))
    expect(sent).toEqual([])
    await projectsSettled(queryClient)
    server.use(getListProjectsMockHandler([project(1, 'Passion'), project(7, 'Sommer')]))
    await userEvent.click(retry)
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    await userEvent.click(save())
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7]])
  })

  it('keeps a refusal with its focus in one field when the projects fail to load after it', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 }))
    const { container } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    const projects = heldRequest('*/api/projects')
    server.use(projects.handler)
    await userEvent.click(save())
    const refusal = await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')
    const focused = refusal.closest('[role="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(focused))
    await projects.asked()
    projects.answer(HttpResponse.error())
    const retry = await within(field()).findByRole('button', { name: 'Try again' })
    expect(field().contains(refusal)).toBe(true)
    expect(document.activeElement).toBe(focused)
    expect(within(field()).queryByRole('checkbox')).toBeNull()
    expect(await violations(container)).toEqual([])
    server.use(getListProjectsMockHandler([project(1, 'Passion')]))
    await userEvent.click(retry)
    await within(field()).findByRole('checkbox', { name: 'Passion' })
    expect(within(field()).queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('ticks the project it was opened from once a list answered with an error status loads again', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    server.use(http.get('*/api/projects', () => new HttpResponse(null, { status: 500 })))
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    expect(screen.queryByRole('checkbox', { name: 'Sommer' })).toBeNull()
    server.use(getListProjectsMockHandler([project(1, 'Passion'), project(7, 'Sommer', { past: true })]))
    await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('treats a project missing from the first list as unknown when a later list holds it', async () => {
    signedIn([project(1, 'Passion')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const sent = answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 }))
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await screen.findByRole('checkbox', { name: 'Passion' })
    server.use(getListProjectsMockHandler([project(1, 'Passion'), project(7, 'Sommer', { past: true })]))
    await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
    expect(queryClient.getQueryData<{ data: ListedProject[] }>(getListProjectsQueryKey())?.data.map(({ name }) => name)).toEqual(['Passion', 'Sommer'])
    expect(ticks()).toEqual(['[ ] Passion'])
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent[0]!.projectIds).toEqual([])
  })

  it('opens the gathering after the project it was opened from was deleted meanwhile', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const sent = answering((body) => {
      if (body.projectIds?.includes(7)) return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 })
      return HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 })
    })
    const { router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7], []])
  })

  it('drops the group of a project deleted meanwhile from the gathering list', async () => {
    let projects = [project(1, 'Passion'), project(7, 'Sommer')]
    signedIn(projects)
    server.use(
      http.get('*/api/projects', () => HttpResponse.json(projects)),
      http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects })),
    )
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 }))
    renderApp('/gatherings')
    const current = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    expect(within(current).getByRole('link', { name: 'Sommer' })).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Create gathering' }))
    await fillRequired()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sommer' }))
    projects = [project(1, 'Passion')]
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')
    await waitFor(() => expect(within(field()).queryByRole('checkbox', { name: 'Sommer' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    const after = (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
    await waitFor(() => expect(within(after).queryByRole('link', { name: 'Sommer' })).toBeNull())
  })

  it('names the project it was opened from when a later list no longer holds it', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 }))
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    server.use(getListProjectsMockHandler([project(1, 'Passion')]))
    await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
    expect(queryClient.getQueryData<{ data: ListedProject[] }>(getListProjectsQueryKey())?.data.map(({ name }) => name)).toEqual(['Passion'])
    await waitFor(() => expect(within(field()).queryByRole('checkbox', { name: 'Sommer' })).toBeNull())
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')).toBeTruthy()
  })

  it('waits for the list of projects before it saves a gathering opened from a project', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    failingProjectPage()
    const pending = heldBackProjects()
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Save' }))).toBe(true))
    expect(sent).toEqual([])
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7]])
  })

  it('waits for the list of projects before save and add another', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const pending = heldBackProjects()
    const sent = storing()
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Save & add another' }))).toBe(true))
    expect(sent).toEqual([])
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Title')))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7]])
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
  })

  it('saves nothing after the list of projects failed and loads it again', async () => {
    signedIn([])
    failingProjectPage()
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await waitFor(() => expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    const pending: ((projects: ListedProject[]) => void)[] = []
    server.use(http.get('*/api/projects', async () => HttpResponse.json(await new Promise<ListedProject[]>((resolve) => pending.push(resolve))), { once: true }))
    await pressWithFocusOnBody(save())
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeTruthy()
    await waitFor(() => expect(isLocked(save())).toBe(false))
    expect(sent).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
    expect(router.state.location.pathname).toBe('/gatherings/new')
    await waitFor(() => expect(pending).toHaveLength(1))
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    expect(screen.queryByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7]])
  })

  it('waits for the counts before it saves a stored gathering', async () => {
    signedIn([])
    const pending = heldBackCounts()
    const sent = answering(() => HttpResponse.json({ errors: [{ field: 'title', code: 'required' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    expect(sent).toEqual([])
    pending[0]!(0)
    await waitFor(() => expect(sent).toHaveLength(1))
  })

  it('saves nothing after the counts failed and loads them again', async () => {
    signedIn([])
    server.use(http.get('*/api/gatherings/1/counts', () => new HttpResponse(null, { status: 500 })))
    const sent = answering(() => HttpResponse.json({ errors: [{ field: 'title', code: 'required' }] }, { status: 422 }))
    const { queryClient, router } = renderApp('/gatherings/1/edit')
    await waitFor(() => expect(queryClient.getQueryState(getGetGatheringCountsQueryKey(1))).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    const pending = heldBackCounts()
    await pressWithFocusOnBody(save())
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect(sent).toEqual([])
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    await waitFor(() => expect(pending).toHaveLength(1))
    pending[0]!(0)
    await waitFor(() => expect(queryClient.getQueryData(getGetGatheringCountsQueryKey(1))).toMatchObject({ status: 200 }))
    await userEvent.click(save())
    await waitFor(() => expect(sent).toHaveLength(1))
  })

  it('saves and adds nothing after the list of projects failed', async () => {
    signedIn([])
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await waitFor(() => expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    const next = screen.getByRole<HTMLButtonElement>('button', { name: 'Save & add another' })
    await pressWithFocusOnBody(next)
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeTruthy()
    await waitFor(() => expect(isLocked(next)).toBe(false))
    expect(sent).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(next))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
    expect(router.state.location.pathname).toBe('/gatherings/new')
  })

  it('does not call a new gathering deleted when the list of projects answers with 404', async () => {
    signedIn([])
    server.use(http.get('*/api/projects', () => new HttpResponse(null, { status: 404 })))
    const sent = storing()
    renderApp('/gatherings/new?project=7')
    await fillRequired()
    await userEvent.click(save())
    expect((await screen.findByText(/did not answer|no longer exists/, outsideField)).textContent).toBe('Adunata did not answer. Try again in a moment.')
    expect(sent).toEqual([])
  })

  it('saves nothing and says so when the list of projects fails again without a connection', async () => {
    signedIn([])
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    onlineManager.setOnline(false)
    onTestFinished(() => onlineManager.setOnline(true))
    await queryClient.resetQueries({ queryKey: getListProjectsQueryKey() })
    expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', fetchStatus: 'idle' })
    await pressWithFocusOnBody(save())
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeTruthy()
    await waitFor(() => expect(isLocked(save())).toBe(false))
    expect(sent).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
    expect(router.state.location.pathname).toBe('/gatherings/new')
  })

  it('saves nothing when the session ends while it waits for the list of projects', async () => {
    signedIn([project(7, 'Sommer')])
    const pending: (() => void)[] = []
    server.use(
      http.get('*/api/projects', () => HttpResponse.error(), { once: true }),
      http.get(
        '*/api/projects',
        async () => {
          await new Promise<void>((resolve) => pending.push(resolve))
          return new HttpResponse(null, { status: 401 })
        },
        { once: true },
      ),
    )
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Save' }))).toBe(true))
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    pending[0]!()
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(sent).toEqual([])
  })

  it('shows a new alert when the list of projects fails twice in a row', async () => {
    signedIn([])
    server.use(http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await waitFor(() => expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    await userEvent.click(save())
    const first = (await screen.findByText('Adunata did not answer. Try again in a moment.', outsideField)).closest('[data-slot="alert"]')
    await waitFor(() => expect(isLocked(save())).toBe(false))
    await waitFor(() => expect(queryClient.getQueryState(getListProjectsQueryKey())).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(false))
    const second = screen.getByText('Adunata did not answer. Try again in a moment.', outsideField).closest('[data-slot="alert"]')
    expect(second).not.toBeNull()
    expect(second).not.toBe(first)
    expect(sent).toEqual([])
  })

  it('sends nothing when the organizer leaves while the save waits for the list of projects', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const pending = heldBackProjects()
    const gatherings = heldBackGatherings()
    storing()
    const requests = recordRequests(server)
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    observeProjects(queryClient)
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    await followDestination('Gatherings')
    await waitFor(() => expect(gatherings).toHaveLength(1))
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    await projectsSettled(queryClient)
    for (const answer of gatherings) answer()
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(requests).not.toContain('POST /api/gatherings')
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('shows no alert and loads nothing again when the list of projects fails while the form is left', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const pending: (() => void)[] = []
    server.use(
      http.get('*/api/projects', () => HttpResponse.error(), { once: true }),
      http.get(
        '*/api/projects',
        async () => {
          await new Promise<void>((resolve) => pending.push(resolve))
          return HttpResponse.error()
        },
        { once: true },
      ),
    )
    const gatherings = heldBackGatherings()
    storing()
    const requests = recordRequests(server)
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    observeProjects(queryClient)
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    await followDestination('Gatherings')
    await waitFor(() => expect(gatherings).toHaveLength(1))
    pending[0]!()
    await projectsSettled(queryClient)
    expect(requests.filter((request) => request === 'GET /api/projects')).toHaveLength(2)
    expect(screen.queryByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeNull()
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await act(resultRendered)
    expect(router.state.location.pathname).toBe('/gatherings/new')
    expect(requests).not.toContain('POST /api/gatherings')
    expect(screen.queryByText('Adunata did not answer. Try again in a moment.', outsideField)).toBeNull()
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('keeps every button disabled while the save waits for the list of projects', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    failingProjectPage()
    const pending = heldBackProjects()
    storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    for (const button of save().closest('form')!.querySelectorAll('button')) expect(isLocked(button) || button.matches(':disabled')).toBe(true)
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it('saves in no project when the awaited list lacks the project it was opened from', async () => {
    signedIn([project(1, 'Passion')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const pending = heldBackProjects()
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    pending[0]!([project(1, 'Passion')])
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[]])
  })

  it('cancels to the list of gatherings when the first list of projects lacks the project it was opened from', async () => {
    signedIn([project(1, 'Passion')])
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const { router } = renderApp('/gatherings/new?project=7')
    await screen.findByRole('checkbox', { name: 'Passion' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('saves at once without a project of origin while the list of projects is held back', async () => {
    signedIn([])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const pending = heldBackProjects()
    const sent = storing()
    const { queryClient, router } = renderApp('/gatherings/new')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent.map(({ projectIds }) => projectIds)).toEqual([[]]))
    for (const answer of pending) answer([])
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
  })

  it('saves at once without a project of origin while the list of projects fails', async () => {
    signedIn([])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()), http.get('*/api/projects', () => HttpResponse.error()))
    const sent = storing()
    const { router } = renderApp('/gatherings/new')
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[]])
  })

  it('names the project it was opened from when the server refuses it as deleted after waiting for the list', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const pending = heldBackProjects()
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 }))
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    loadProjectsAgain(queryClient)
    await waitFor(() => expect(pending).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    pending[0]!([project(1, 'Passion'), project(7, 'Sommer')])
    expect(await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')).toBeTruthy()
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('opens the gathering after the tick of the project it was opened from was removed', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const sent = storing()
    const { router } = renderApp('/gatherings/new?project=7')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sommer', checked: true }))
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[]])
  })

  it('opens the gathering when the server stored it outside the project it was opened from', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), http.get('*/api/gatherings/:id/overview', () => HttpResponse.error()))
    const sent = answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: [], id: 20 }, { status: 201 }))
    const { router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent.map(({ projectIds }) => projectIds)).toEqual([[7]])
  })

  it('cancels to the list of gatherings after the project it was opened from was deleted meanwhile', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 }))
    const { router } = renderApp('/gatherings/new?project=7')
    await fillRequired()
    await screen.findByRole('checkbox', { name: 'Sommer', checked: true })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('returns to the project it was opened from when the list fails', async () => {
    signedIn([])
    server.use(
      http.get('*/api/projects', () => HttpResponse.error()),
      http.get('*/api/projects/:id', () => HttpResponse.error()),
      http.get('*/api/projects/:id/gatherings', () => HttpResponse.error()),
    )
    const { router } = renderApp('/gatherings/new?project=7')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it('removes the new ticks when the gathering was cancelled meanwhile', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1] })
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'cancelled' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const text = await screen.findByText('This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.')
    await waitFor(() => expect(document.activeElement).toBe(text.closest('[data-slot="field-error"]')))
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium', '[ ] Passion'])
    expect(deutsch('error-projects-cancelled')).toBe('Dieses Treffen wurde inzwischen abgesagt. Ein abgesagtes Treffen kommt in kein Projekt.')
  })

  it('lists every project for a gathering with invited members', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1] }, 3)
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Passion' })
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium', '[ ] Passion'])
  })

  it('lists the projects for a gathering with invited members in no project', async () => {
    signedIn([project(1, 'Weihnachtsoratorium')], rehearsal, 3)
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(ticks()).toEqual(['[ ] Weihnachtsoratorium'])
  })

  it('removes the tick of the only project, deleted meanwhile', async () => {
    signedIn([project(2, 'Passion')])
    answering(() => {
      server.use(getListProjectsMockHandler([]))
      return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '2' }] }, { status: 422 })
    })
    renderApp('/gatherings/new')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const text = await screen.findByText('The project Passion no longer exists. Its tick is removed. Save again.')
    await waitFor(() => expect(document.activeElement).toBe(text.closest('[data-slot="field-error"]')))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Passion' })).toBeNull())
    expect(screen.getByText('The project Passion no longer exists. Its tick is removed. Save again.')).toBeTruthy()
    expect(deutsch('error-project-deleted', { name: 'Passion' })).toBe('Das Projekt Passion gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.')
  })

  it('keeps the ticks after save and add another', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')])
    const sent = answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 }))
    renderApp('/gatherings/new')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' }))
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.projectIds).toEqual([1])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Title')))
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium', '[ ] Passion'])
  })

  it('keeps the tick of the project it was opened from after save and add another', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    const sent = answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 }))
    renderApp('/gatherings/new?project=7')
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Title')))
    expect(sent[0]!.projectIds).toEqual([7])
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
  })

  it('sends the projects a changed gathering keeps', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1, 2] }, 3)
    const sent = answering(() => new HttpResponse(null, { status: 500 }))
    renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    expect(sent.map((body) => body.projectIds)).toEqual([[1]])
  })
})

/** Members with the ids from `first` on, the last `inactive` of them inactive. */
function members(first: number, count: number, inactive = 0): LineUpMember[] {
  return Array.from({ length: count }, (_, index) => ({
    memberId: first + index,
    firstName: `First${first + index}`,
    lastName: `Last${first + index}`,
    sectionId: null,
    active: index < count - inactive,
    counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 },
    lapsingAcceptances: 0,
    notifiable: false,
    remindable: false,
    linkActive: false,
  }))
}

/** Serves the line-up of each project by its id, an empty one for every other project. */
function withLineUps(lineUps: Partial<Record<number, LineUpMember[]>>) {
  server.use(http.get('*/api/projects/:id/line-up', ({ params }) => HttpResponse.json(lineUps[Number(params.id)] ?? [])))
}

function preview() {
  return document.querySelector<HTMLElement>('[data-slot="projects-preview"]')
}

/** The sentences of the preview joined by a space, or null without a preview. */
function previewText() {
  const shown = preview()
  return shown && [...shown.querySelectorAll('p')].map((sentence) => sentence.textContent).join(' ')
}

function announced() {
  return document.querySelector('[data-slot="projects-preview-status"]')!.textContent
}

const oratorio = project(1, 'Weihnachtsoratorium')
const passion = project(2, 'Passion')
const sommer = project(3, 'Sommer')

async function tick(...names: string[]) {
  for (const name of names) await userEvent.click(await screen.findByRole('checkbox', { name }))
}

describe('preview below the field of the projects', () => {
  it.each([
    { name: 'one project', lineUps: { 1: members(100, 25) }, ticked: ['Weihnachtsoratorium'], text: '25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.' },
    { name: 'one member', lineUps: { 1: members(100, 1) }, ticked: ['Weihnachtsoratorium'], text: 'One member of the line-up of Weihnachtsoratorium stands at this gathering after saving.' },
    {
      name: 'two projects with shared members',
      lineUps: { 1: members(100, 25), 2: members(119, 31) },
      ticked: ['Weihnachtsoratorium', 'Passion'],
      text: '50 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, 6 of them are in both.',
    },
    {
      name: 'two projects with one shared member',
      lineUps: { 1: members(100, 25), 2: members(124, 2) },
      ticked: ['Weihnachtsoratorium', 'Passion'],
      text: '26 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, one of them is in both.',
    },
    {
      name: 'one member in two line-ups',
      lineUps: { 1: members(100, 1), 2: members(100, 1) },
      ticked: ['Weihnachtsoratorium', 'Passion'],
      text: 'One member of the line-up of Weihnachtsoratorium and Passion stands at this gathering after saving and is in both.',
    },
    {
      name: 'two projects without a shared member',
      lineUps: { 1: members(100, 25), 2: members(200, 15) },
      ticked: ['Weihnachtsoratorium', 'Passion'],
      text: '40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving.',
    },
    {
      name: 'three projects',
      lineUps: { 1: members(100, 30), 2: members(126, 24), 3: members(146, 24) },
      ticked: ['Weihnachtsoratorium', 'Passion', 'Sommer'],
      text: '70 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, 8 of them are in more than one.',
    },
    {
      name: 'three projects with one shared member',
      lineUps: { 1: members(100, 10), 2: members(109, 10), 3: members(119, 11) },
      ticked: ['Weihnachtsoratorium', 'Passion', 'Sommer'],
      text: '30 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, one of them is in more than one.',
    },
    {
      name: 'one member in three line-ups',
      lineUps: { 1: members(100, 1), 2: members(100, 1), 3: members(100, 1) },
      ticked: ['Weihnachtsoratorium', 'Passion', 'Sommer'],
      text: 'One member of the line-up of Weihnachtsoratorium, Passion, and Sommer stands at this gathering after saving and is in more than one.',
    },
    {
      name: 'one project with and one without a line-up',
      lineUps: { 1: members(100, 25) },
      ticked: ['Weihnachtsoratorium', 'Sommer'],
      text: '25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.',
    },
    {
      name: 'an inactive member',
      lineUps: { 1: members(100, 26, 1) },
      ticked: ['Weihnachtsoratorium'],
      text: '25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving. One inactive member does not join.',
    },
    {
      name: 'two inactive members',
      lineUps: { 1: members(100, 26, 1), 2: members(200, 16, 1) },
      ticked: ['Weihnachtsoratorium', 'Passion'],
      text: '40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving. 2 inactive members do not join.',
    },
    {
      name: 'an inactive member of a project without active ones',
      lineUps: { 1: members(100, 25), 3: members(300, 1, 1) },
      ticked: ['Weihnachtsoratorium', 'Sommer'],
      text: '25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving. One inactive member does not join.',
    },
  ])('counts the members who join with $name', async ({ lineUps, ticked, text }) => {
    signedIn([oratorio, passion, sommer])
    withLineUps(lineUps)
    const { container } = renderApp('/gatherings/new')
    await tick(...ticked)
    await waitFor(() => expect(previewText()).toBe(text))
    expect(field().contains(preview())).toBe(true)
    expect(within(field()).getAllByRole('checkbox').at(-1)!.compareDocumentPosition(preview()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(preview()!.className).toContain('border-foreground')
    expect(await violations(container)).toEqual([])
  })

  it.each([
    [['Weihnachtsoratorium'], '25 Mitwirkende im Projekt Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen.'],
    [['Weihnachtsoratorium', 'Passion'], '40 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen.'],
  ])('counts the members who join from %j in German', async (ticked, text) => {
    signedIn([oratorio, passion, sommer])
    withLineUps({ 1: members(100, 25), 2: members(200, 15) })
    const { switchTo } = renderApp('/gatherings/new')
    await tick(...ticked)
    await waitFor(() => expect(previewText()).toMatch(/stand at this gathering after saving/))
    switchTo('de')
    expect(previewText()).toBe(text)
  })

  it('says the texts of joining in German', () => {
    expect(deutsch('projects-preview-join', { count: 25, projects: 1, names: 'Weihnachtsoratorium' })).toBe('25 Mitwirkende im Projekt Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen.')
    expect(deutsch('projects-preview-join', { count: 1, projects: 1, names: 'Weihnachtsoratorium' })).toBe('Einer der Mitwirkenden im Projekt Weihnachtsoratorium steht nach dem Speichern an diesem Treffen.')
    expect(deutsch('projects-preview-join-both', { count: 50, names: 'Weihnachtsoratorium und Passion', shared: 6 })).toBe('50 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, 6 davon wirken in beiden mit.')
    expect(deutsch('projects-preview-join-several', { count: 70, names: 'Weihnachtsoratorium, Passion und Sommer', shared: 8 })).toBe('70 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, 8 davon wirken in mehreren mit.')
    expect(deutsch('projects-preview-join-both', { count: 26, names: 'Weihnachtsoratorium und Passion', shared: 1 })).toBe('26 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, einer davon wirkt in beiden mit.')
    expect(deutsch('projects-preview-join-both', { count: 1, names: 'Weihnachtsoratorium und Passion', shared: 1 })).toBe('Einer der Mitwirkenden in den Projekten Weihnachtsoratorium und Passion steht nach dem Speichern an diesem Treffen und wirkt in beiden mit.')
    expect(deutsch('projects-preview-join-several', { count: 30, names: 'Weihnachtsoratorium, Passion und Sommer', shared: 1 })).toBe('30 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, einer davon wirkt in mehreren mit.')
    expect(deutsch('projects-preview-join-several', { count: 1, names: 'Weihnachtsoratorium, Passion und Sommer', shared: 1 })).toBe('Einer der Mitwirkenden in den Projekten Weihnachtsoratorium, Passion und Sommer steht nach dem Speichern an diesem Treffen und wirkt in mehreren mit.')
    expect(deutsch('projects-preview-inactive', { count: 1 })).toBe('Ein inaktives Mitglied kommt nicht dazu.')
    expect(deutsch('projects-preview-inactive', { count: 2 })).toBe('2 inaktive Mitglieder kommen nicht dazu.')
    expect(deutsch('projects-preview-leave', { count: 25 })).toBe('Alle 25 bleiben an diesem Treffen.')
    expect(deutsch('projects-preview-leave', { count: 1 })).toBe('Ein Mitglied bleibt an diesem Treffen.')
  })

  it('shows no preview for a project without an active member in its line-up', async () => {
    signedIn([oratorio, sommer])
    withLineUps({ 3: members(300, 2, 2) })
    renderApp('/gatherings/new')
    await tick('Sommer')
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(preview()).toBeNull()
    expect(announced()).toBe('')
  })

  it('shows no preview while a line-up fails to load', async () => {
    signedIn([oratorio, passion])
    withLineUps({ 1: members(100, 25) })
    server.use(http.get('*/api/projects/2/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/gatherings/new')
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(preview()).not.toBeNull())
    await tick('Passion')
    await waitFor(() => expect(preview()).toBeNull())
  })

  it('leaves out the preview when a refetch of a line-up fails', async () => {
    signedIn([oratorio])
    withLineUps({ 1: members(100, 25) })
    const { queryClient } = renderApp('/gatherings/new')
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(preview()).not.toBeNull())
    server.use(http.get('*/api/projects/1/line-up', () => HttpResponse.error()))
    await act(() => queryClient.refetchQueries({ queryKey: getListLineUpQueryKey(1) }))
    await waitFor(() => expect(preview()).toBeNull())
  })

  it('shows no preview of joining for a gathering whose last day has passed', async () => {
    signedIn([oratorio], { ...rehearsal, start: { date: '2020-03-12' }, end: { date: '2020-03-14' }, ended: true })
    withLineUps({ 1: members(100, 25) })
    renderApp('/gatherings/1/edit')
    await tick('Weihnachtsoratorium')
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(preview()).toBeNull()
  })

  it('shows no preview while a tick joins a project for a gathering with invited members', async () => {
    signedIn([oratorio, passion], rehearsal, 3)
    withLineUps({ 2: members(100, 25) })
    renderApp('/gatherings/1/edit')
    await tick('Passion')
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(preview()).toBeNull()
  })

  it.each([
    { invitationCount: 25, text: 'All 25 stay at this gathering.' },
    { invitationCount: 1, text: 'One member stays at this gathering.' },
  ])('says that $invitationCount invited stay when the gathering leaves a project', async ({ invitationCount, text }) => {
    signedIn([oratorio], { ...rehearsal, projectIds: [1] }, invitationCount)
    renderApp('/gatherings/1/edit')
    expect(preview()).toBeNull()
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(previewText()).toBe(text))
    expect(announced()).toBe(text)
    await tick('Weihnachtsoratorium')
    expect(preview()).toBeNull()
    expect(announced()).toBe('')
  })

  it('stays silent until the organizer changes a tick after the counts arrived', async () => {
    signedIn([oratorio, passion])
    withLineUps({ 1: members(100, 3), 2: members(200, 2) })
    const pending = heldBackCounts()
    renderApp('/gatherings/1/edit')
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(pending).toHaveLength(1))
    expect(preview()).toBeNull()
    expect(announced()).toBe('')
    pending[0]!(0)
    await waitFor(() => expect(previewText()).toBe('3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.'))
    expect(announced()).toBe('')
    await tick('Passion')
    await waitFor(() => expect(announced()).toBe('5 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving.'))
  })

  it('stays silent when the counts come back after a failed reload', async () => {
    signedIn([oratorio])
    withLineUps({ 1: members(100, 3) })
    const { queryClient } = renderApp('/gatherings/1/edit')
    const sentence = '3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.'
    await waitFor(() => expect(queryClient.getQueryData(getGetGatheringCountsQueryKey(1))).toMatchObject({ status: 200 }))
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(announced()).toBe(sentence))
    server.use(http.get('*/api/gatherings/1/counts', () => new HttpResponse(null, { status: 500 }), { once: true }))
    await act(() => queryClient.refetchQueries({ queryKey: getGetGatheringCountsQueryKey(1) }))
    await waitFor(() => expect(preview()).toBeNull())
    await act(() => queryClient.refetchQueries({ queryKey: getGetGatheringCountsQueryKey(1) }))
    await waitFor(() => expect(previewText()).toBe(sentence))
    expect(announced()).toBe('')
  })

  it('shows no preview when the counts of the gathering fail to load', async () => {
    signedIn([oratorio], { ...rehearsal, projectIds: [1] })
    server.use(http.get('*/api/gatherings/1/counts', () => new HttpResponse(null, { status: 500 })))
    const { queryClient } = renderApp('/gatherings/1/edit')
    await waitFor(() => expect(queryClient.getQueryState(getGetGatheringCountsQueryKey(1))).toMatchObject({ status: 'error', fetchStatus: 'idle' }))
    await tick('Weihnachtsoratorium')
    expect(preview()).toBeNull()
    expect(announced()).toBe('')
  })

  it('says nothing about members who stay when the gathering leaves one project and joins another', async () => {
    signedIn([oratorio, passion], { ...rehearsal, projectIds: [2] }, 25)
    withLineUps({ 1: members(100, 3) })
    renderApp('/gatherings/1/edit')
    await tick('Passion')
    await waitFor(() => expect(previewText()).toBe('All 25 stay at this gathering.'))
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(preview()).toBeNull())
  })

  it('counts the line-up of a project the gathering already lies in, as saving places it', async () => {
    signedIn([oratorio, passion], { ...rehearsal, projectIds: [1] })
    withLineUps({ 1: members(100, 3), 2: members(200, 2) })
    renderApp('/gatherings/1/edit')
    await waitFor(() => expect(previewText()).toBe('3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.'))
    expect(announced()).toBe('')
    await tick('Passion')
    await waitFor(() => expect(previewText()).toBe('5 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving.'))
  })

  it('shows no preview when an ended gathering leaves a project', async () => {
    signedIn([oratorio], { ...rehearsal, projectIds: [1], ended: true }, 25)
    renderApp('/gatherings/1/edit')
    await tick('Weihnachtsoratorium')
    expect(screen.getByRole('checkbox', { name: 'Weihnachtsoratorium' }).getAttribute('aria-checked')).toBe('false')
    expect(preview()).toBeNull()
  })

  it('shows no preview when a gathering without invitations leaves a project', async () => {
    signedIn([oratorio], { ...rehearsal, projectIds: [1] })
    renderApp('/gatherings/1/edit')
    await tick('Weihnachtsoratorium')
    expect(screen.getByRole('checkbox', { name: 'Weihnachtsoratorium' }).getAttribute('aria-checked')).toBe('false')
    expect(preview()).toBeNull()
  })

  it('speaks only the first sentence after a change of a tick and nothing once the preview vanishes', async () => {
    signedIn([oratorio])
    withLineUps({ 1: members(100, 26, 1) })
    renderApp('/gatherings/new')
    await tick('Weihnachtsoratorium')
    await waitFor(() => expect(announced()).toBe('25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.'))
    expect(previewText()).toContain('One inactive member does not join.')
    for (const element of [preview()!, ...preview()!.querySelectorAll('*')]) {
      expect(element.getAttribute('role')).toBeNull()
      expect(element.getAttribute('aria-live')).toBeNull()
    }
    await tick('Weihnachtsoratorium')
    expect(preview()).toBeNull()
    expect(announced()).toBe('')
  })

  it('speaks nothing when the form opens with a ticked project', async () => {
    signedIn([oratorio])
    withLineUps({ 1: members(100, 25) })
    renderApp('/gatherings/new?project=1')
    await waitFor(() => expect(previewText()).toBe('25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.'))
    expect(announced()).toBe('')
  })
})

describe('refused projects of a gathering', () => {
  it('names two deleted projects in the language chosen after the list has loaded again', async () => {
    const winter = project(3, 'Winter')
    signedIn([project(1, 'Passion'), project(2, 'Sommer'), winter])
    const errors = [1, 2].map((id) => ({ field: 'projectIds', code: 'deleted', conflict: String(id) }))
    answering(() => {
      server.use(getListProjectsMockHandler([winter]))
      return HttpResponse.json({ errors }, { status: 422 })
    })
    const { switchTo } = renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sommer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The project Passion no longer exists. Its tick is removed. Save again. The project Sommer no longer exists. Its tick is removed. Save again.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Passion' })).toBeNull())
    switchTo('de')
    expect(screen.getByText(`${deutsch('error-project-deleted', { name: 'Passion' })} ${deutsch('error-project-deleted', { name: 'Sommer' })}`)).toBeTruthy()
  })
})

describe('save of a deleted gathering', () => {
  it('names the deletion when the counts no longer load', async () => {
    signedIn([])
    server.use(http.get('*/api/gatherings/1/counts', () => new HttpResponse(null, { status: 404 })))
    const sent = storing()
    renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This gathering no longer exists.')).toBeTruthy()
    expect(sent).toEqual([])
  })
})

describe('sign of a running save', () => {
  showSignsAtOnce()

  it.each([
    ['Save', 'Save & add another'],
    ['Save & add another', 'Save'],
  ])('shows on "%s" alone while "%s" is disabled', async (pressed, other) => {
    signedIn([project(1, 'Passion')])
    const request = heldRequest('*/api/gatherings', 'post')
    server.use(request.handler)
    renderApp('/gatherings/new')
    await fillRequired()
    const button = screen.getByRole('button', { name: pressed })
    await userEvent.click(button)
    await waitFor(() => expect(spinningControls()).toEqual([button]))
    expect(screen.getByRole('button', { name: other }).matches(':disabled')).toBe(true)
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
  })
})
