// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListProjectsQueryKey } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getGetGatheringMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler, getListInvitationsMockHandler, getListMembersMockHandler, getListProjectsMockHandler } from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const rehearsal: Gathering = {
  id: 1,
  title: 'Rehearsal weekend',
  places: ['Wernigerode'],
  description: null,
  firstDay: '2027-03-12',
  lastDay: '2027-03-14',
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
  invited: false,
  invitationCount: 0,
}

function project(id: number, name: string, changes: Partial<Project> = {}): Project {
  return { id, name, description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0, ...changes }
}

/** The current projects "Project 1" to "Project count", in this order. */
function numbered(count: number) {
  return Array.from({ length: count }, (_, index) => project(index + 1, `Project ${index + 1}`))
}

function signedIn(projects: Project[], gathering: Gathering = rehearsal) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }),
    getListProjectsMockHandler(projects),
    getGetGatheringMockHandler(gathering),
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
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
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
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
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
    expect(within(field()).queryByText('Only a gathering without invited members can join a project.')).toBeNull()
  })

  it('names no invited members for a cancelled gathering that has them', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1], cancelled: true, invited: true })
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium'])
    expect(within(field()).queryByText('Only a gathering without invited members can join a project.')).toBeNull()
  })

  it('ticks the project it was opened from once a failed list loads again', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    server.use(http.get('*/api/projects', () => HttpResponse.error(), { once: true }))
    renderApp('/gatherings/new?project=7')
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
    renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    await waitFor(() => expect(pending).toHaveLength(1))
    for (const answer of pending) answer()
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('ticks the project it was opened from once a list answered with an error status loads again', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer', { past: true })])
    server.use(http.get('*/api/projects', () => new HttpResponse(null, { status: 500 })))
    const { queryClient } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    expect(screen.queryByRole('group', { name: 'Projects' })).toBeNull()
    server.use(getListProjectsMockHandler([project(1, 'Passion'), project(7, 'Sommer', { past: true })]))
    await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
    await screen.findByRole('checkbox', { name: 'Sommer' })
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Probe')
  })

  it('treats a project missing from the first list as unknown when a later list holds it', async () => {
    signedIn([project(1, 'Passion')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]))
    const sent = answering((body) => HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 }))
    const { queryClient, router } = renderApp('/gatherings/new?project=7')
    await screen.findByRole('checkbox', { name: 'Passion' })
    server.use(getListProjectsMockHandler([project(1, 'Passion'), project(7, 'Sommer', { past: true })]))
    await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
    expect(queryClient.getQueryData<{ data: Project[] }>(getListProjectsQueryKey())?.data.map(({ name }) => name)).toEqual(['Passion', 'Sommer'])
    expect(ticks()).toEqual(['[ ] Passion'])
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/20'))
    expect(sent[0]!.projectIds).toEqual([])
  })

  it('opens the gathering after the project it was opened from was deleted meanwhile', async () => {
    signedIn([project(1, 'Passion'), project(7, 'Sommer')])
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]))
    const sent = answering((body) => {
      if (body.projectIds?.includes(7)) return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '7' }] }, { status: 422 })
      return HttpResponse.json({ ...rehearsal, title: body.title, projectIds: body.projectIds ?? [], id: 20 }, { status: 201 })
    })
    const { router } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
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
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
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
    expect(queryClient.getQueryData<{ data: Project[] }>(getListProjectsQueryKey())?.data.map(({ name }) => name)).toEqual(['Passion'])
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The project Sommer no longer exists. Its tick is removed. Save again.')).toBeTruthy()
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

  it('lets a gathering with invited members only leave its projects', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1], invited: true })
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(ticks()).toEqual(['[x] Weihnachtsoratorium'])
    expect(within(field()).getByText('Only a gathering without invited members can join a project.')).toBeTruthy()
    expect(deutsch('projects-invited-only')).toBe('In ein Projekt kommt nur ein Treffen ohne Eingeladene.')
  })

  it('shows only the sentence for a gathering with invited members in no project', async () => {
    signedIn([project(1, 'Weihnachtsoratorium')], { ...rehearsal, invited: true })
    renderApp('/gatherings/1/edit')
    expect(await screen.findByText('Only a gathering without invited members can join a project.')).toBeTruthy()
    expect(within(field()).queryAllByRole('checkbox')).toEqual([])
  })

  it('removes the new ticks when members were invited meanwhile', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1] })
    answering(() => {
      server.use(getGetGatheringMockHandler({ ...rehearsal, projectIds: [1], invited: true }))
      return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'invited' }] }, { status: 422 })
    })
    renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const text = await screen.findByText('Members were invited to this gathering in the meantime. Only a gathering without invited members can join a project.')
    await waitFor(() => expect(document.activeElement).toBe(text.closest('[data-slot="field-error"]')))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Rehearsal weekend')
    await waitFor(() => expect(ticks()).toEqual(['[x] Weihnachtsoratorium']))
    expect(within(field()).queryByText('Only a gathering without invited members can join a project.')).toBeNull()
    expect(deutsch('error-projects-invited')).toBe('Inzwischen sind Mitglieder zu diesem Treffen eingeladen. In ein Projekt kommt nur ein Treffen ohne Eingeladene.')
  })

  it('keeps the sentence for invited members when a project of the gathering was deleted meanwhile', async () => {
    signedIn([project(1, 'Weihnachtsoratorium')], { ...rehearsal, projectIds: [1], invited: true })
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '1' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again.')).toBeTruthy()
    expect(within(field()).getByText('Only a gathering without invited members can join a project.')).toBeTruthy()
  })

  it('hides the sentence for invited members when the gathering was cancelled meanwhile', async () => {
    signedIn([project(1, 'Weihnachtsoratorium')], { ...rehearsal, projectIds: [1], invited: true })
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'cancelled' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.')).toBeTruthy()
    expect(within(field()).queryByText('Only a gathering without invited members can join a project.')).toBeNull()
  })

  it('removes the tick of the only project, deleted meanwhile', async () => {
    signedIn([project(2, 'Passion')])
    answering(() => {
      server.use(getListProjectsMockHandler([]))
      return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '2' }] }, { status: 422 })
    })
    renderApp('/gatherings/new')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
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
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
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
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Title')))
    expect(sent[0]!.projectIds).toEqual([7])
    expect(ticks()).toEqual(['[ ] Passion', '[x] Sommer'])
  })

  it('sends the projects a changed gathering keeps', async () => {
    signedIn([project(1, 'Weihnachtsoratorium'), project(2, 'Passion')], { ...rehearsal, projectIds: [1, 2], invited: true })
    const sent = answering(() => new HttpResponse(null, { status: 500 }))
    renderApp('/gatherings/1/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    expect(sent.map((body) => body.projectIds)).toEqual([[1]])
  })
})
