// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { getGetProjectQueryKey, getListGatheringsQueryKey, getListProjectGatheringsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, LineUpMember, ListedProject, Member, ProjectGathering } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { formatSpan } from '@/l10n/dates'
import { dayOf } from '@/lib/dayOrTime'
import type { Translate } from '@/l10n/translate'
import { gone, refusal } from '@/testing/answers'
import { focusedHeading, pressWithFocusOnBody, renderApp, violations } from '@/testing/app'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { refuseBrowserStorage, reloadInBrowser, renderInBrowser } from '@/testing/browserHistory'
import { recordHeadings } from '@/testing/headings'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const miriam: Member = { id: 1, firstName: 'Miriam', lastName: 'Çelik', mail: 'm@example.org', language: 'en', active: true, sectionId: null }
const ben: Member = { ...miriam, id: 2, firstName: 'Ben', lastName: 'Adler' }
const clara: Member = { ...miriam, id: 3, firstName: 'Clara', lastName: 'Schumann' }
const mia: Member = { ...miriam, id: 4, firstName: 'Mia', lastName: 'Lorenz' }
const tom: Member = { ...miriam, id: 5, firstName: 'Tom', lastName: 'Ritter', active: false }
const lea: Member = { ...miriam, id: 6, firstName: 'Lea', lastName: 'Vogel' }
const members = [miriam, ben, clara, mia, tom, lea]

const rehearsal: Gathering = {
  id: 31,
  title: 'Probe',
  places: ['Wernigerode'],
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
  projects: [{ id: 7, name: 'Weihnachtsoratorium' }],
}
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

function entry(id: number, title: string, firstDay: string, lastDay = firstDay, changes: Partial<Gathering> = {}): ProjectGathering {
  return { gathering: { ...rehearsal, id, title, start: { date: firstDay }, end: { date: lastDay }, ...changes }, counts, otherProjects: [] }
}

const three = [entry(31, 'Probenwochenende', '2027-03-12', '2027-03-14'), entry(32, 'Generalprobe', '2027-12-16'), entry(33, 'Konzert', '2027-12-17')]

function project(id: number, name: string, activeLineUpCount: number): ListedProject {
  return { id, name, description: null, firstDay: '2027-03-12', lastDay: '2027-12-17', gatheringCount: 3, past: false, activeLineUpCount }
}

function inLineUp(person: Member): LineUpMember {
  return { memberId: person.id, firstName: person.firstName, lastName: person.lastName, sectionId: null, active: person.active, counts, lapsingAcceptances: 0, notifiable: false, remindable: false, linkActive: false }
}

type Setup = { name?: string; upcoming?: ProjectGathering[]; lineUp?: Member[]; asked?: Member[]; projects?: ListedProject[]; invitees?: Member[] }

function handlers({ name = 'Weihnachtsoratorium', upcoming = three, lineUp = [clara], asked = [ben], projects = [], invitees = [] }: Setup = {}) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(miriam),
    getListMembersMockHandler(members),
    getListSectionsMockHandler([]),
    getListProjectsMockHandler(projects),
    getListGatheringsMockHandler({
      upcoming: [{ gathering: { ...rehearsal, id: 40, title: 'Stimmprobe', projectIds: [], projects: [] }, counts: { ...counts, pending: invitees.length } }],
      past: [],
      projects,
    }),
    http.get('*/api/projects/7', () => HttpResponse.json(project(7, name, lineUp.length))),
    http.get('*/api/projects/7/gatherings', () => HttpResponse.json({ upcoming, pastAndCancelled: [] })),
    http.get('*/api/projects/:id/line-up', ({ params }) => HttpResponse.json((params.id === '7' ? lineUp : [miriam, clara, mia]).map(inLineUp))),
    http.get('*/api/projects/7/shortlist', () => HttpResponse.json([])),
    http.get('*/api/projects/7/asked', () => HttpResponse.json(asked.map((person) => ({ memberId: person.id, firstName: person.firstName, lastName: person.lastName, active: person.active, declineCount: 0, mail: 'sent' })))),
    http.get('*/api/gatherings/40/invitations', () =>
      HttpResponse.json(invitees.map((invitee) => ({ id: 400 + invitee.id, memberId: invitee.id, firstName: invitee.firstName, lastName: invitee.lastName, linkActive: true, notified: true, mail: 'sent' }))),
    ),
    http.get('*/api/projects/7/line-up/:memberId', () => new HttpResponse(null, { status: 404 })),
  )
}

function openChoice(setup: Setup = {}) {
  handlers(setup)
  return renderApp('/projects/7/invite')
}

function recordInvite(status = 201) {
  const sent: unknown[] = []
  server.use(
    http.post('*/api/projects/7/invitations', async ({ request }) => {
      const body = (await request.json()) as { memberIds: number[] }
      sent.push(body)
      return status === 201 ? HttpResponse.json({ count: body.memberIds.length }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return sent
}

function holdInvite() {
  let release!: () => void
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.post('*/api/projects/7/invitations', async ({ request }) => {
      const body = (await request.json()) as { memberIds: number[] }
      await released
      return HttpResponse.json({ count: body.memberIds.length }, { status: 201 })
    }),
  )
  return release
}

async function sendFromProject(router: ReturnType<typeof openChoice>['router']) {
  await screen.findByRole('heading', { level: 1, name: 'Invite members' })
  await router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } })
  await router.navigate({ to: '/projects/$projectId/invite', params: { projectId: '7' } })
  await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
  await userEvent.click(box(/Ben Adler/))
  await continueToCheck()
  await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
}

const box = (name: RegExp) => screen.getByRole('checkbox', { name })
const headBox = () => screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Select all shown' })
const rowBoxes = () => screen.queryAllByRole('checkbox').filter((checkbox) => checkbox.closest('li'))
const stateOf = (checkbox: HTMLElement) => checkbox.getAttribute('aria-checked')
const statusLine = () => screen.getByText(/members selected|selected, /, { selector: 'p:not([role]) span' })
const row = async (name: string) => (await screen.findByText(name)).closest('li')!

async function applyPreselection(option: RegExp) {
  await userEvent.click(await screen.findByRole('button', { name: /Apply a preselection/ }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

async function continueToCheck() {
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  return screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
}

describe('selection of members for a project', () => {
  it('keeps the step "Check" when a navigation to the same address fails to load the project again', async () => {
    const { router, queryClient } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    server.use(http.get('*/api/projects/7', () => new HttpResponse(null, { status: 500 })))
    await queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(7), refetchType: 'none' })
    await act(() => router.navigate({ to: '.', search: true, state: true, replace: true }))
    expect(queryClient.getQueryState(getGetProjectQueryKey(7))?.status).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(screen.queryByText('The page is not loading right now')).toBeNull()
  })

  it('keeps the breadcrumbs in the step "Check"', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    const choice = breadcrumbs()
    expect(choice.at(-1)).toEqual(['Invite members', null])
    await continueToCheck()
    expect(breadcrumbs()).toEqual(choice)
  })

  it('marks the line-up and the asked members and leaves out inactive ones', async () => {
    const { container } = openChoice()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invite members' })).toBeTruthy()
    expect(await screen.findByText('to Weihnachtsoratorium with 3 upcoming gatherings')).toBeTruthy()
    const claraRow = await row('Clara Schumann')
    expect(claraRow.textContent).toContain('in the line-up')
    expect(within(claraRow).queryByRole('checkbox')).toBeNull()
    const benRow = await row('Ben Adler')
    expect(benRow.textContent).toContain('asked')
    expect(within(benRow).getByRole('checkbox').getAttribute('aria-checked')).toBe('false')
    expect(box(/Mia Lorenz/)).toBeTruthy()
    expect(screen.queryByText(/Tom Ritter/)).toBeNull()
    expect(rowBoxes()).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/projects/7')
    expect(await violations(container)).toEqual([])
    expect(deutsch('invite-in-line-up')).toBe('wirkt mit')
    expect(deutsch('invite-asked')).toBe('angefragt')
    expect(deutsch('project-invite-subtitle', { name: 'Passion', count: 3 })).toBe('zum Projekt Passion mit 3 kommenden Treffen')
    expect(deutsch('project-invite-subtitle', { name: 'Passion', count: 1 })).toBe('zum Projekt Passion mit einem kommenden Treffen')
  })

  it.each(['asked', 'gatherings'])('moves the focus to the main heading once "Try again" loads the choice after a failure of %s', async (list) => {
    handlers()
    server.use(http.get(`*/api/projects/7/${list}`, () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/projects/7/invite')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('checkbox', { name: /Ben Adler/ })
    await waitFor(() => expect(focusedHeading()).toBe('H1 Invite members'))
  })

  it('names one upcoming gathering in its own form', async () => {
    openChoice({ name: 'Passion', upcoming: [three[0]!] })
    expect(await screen.findByText('to Passion with one upcoming gathering')).toBeTruthy()
  })

  it('leads to the page of the project while no gathering takes responses', async () => {
    const { router } = openChoice({ upcoming: [entry(31, 'Probe', '2027-03-12', '2027-03-12', { deadlinePassed: true })] })
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it('leads to the page of the project in place of the choice when "Try again" finds no gathering that takes responses', async () => {
    handlers({ upcoming: [entry(31, 'Probe', '2027-03-12', '2027-03-12', { deadlinePassed: true })] })
    server.use(http.get('*/api/projects/7/gatherings', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { router } = renderApp('/projects/7/invite')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(router.history.length).toBe(1)
  })

  it('offers "Try again" in place of leaving when an old list without an open gathering fails to load again', async () => {
    handlers({ upcoming: [] })
    const { router, queryClient } = renderApp('/projects/7')
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    await waitFor(() => expect(queryClient.getQueryState(getListProjectGatheringsQueryKey(7))?.status).toBe('success'))
    server.use(http.get('*/api/projects/7/gatherings', () => new HttpResponse(null, { status: 500 })))
    await queryClient.invalidateQueries({ refetchType: 'none' })
    await act(() => router.navigate({ to: '/projects/$projectId/invite', params: { projectId: '7' } }))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(router.state.location.pathname).toBe('/projects/7/invite')
    expect(screen.queryByRole('checkbox')).toBeNull()
    handlers()
    await userEvent.click(retry)
    expect(await screen.findByRole('checkbox', { name: /Mia Lorenz/ })).toBeTruthy()
    await waitFor(() => expect(focusedHeading()).toBe('H1 Invite members'))
  })

  it('leaves an organizer who pressed another link on the way there when "Try again" finds no gathering that takes responses', async () => {
    handlers()
    server.use(http.get('*/api/projects/7/gatherings', () => new HttpResponse(null, { status: 500 })))
    const { router, queryClient } = renderApp('/projects/7/invite')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    await waitFor(() => expect(queryClient.getQueryState(getListGatheringsQueryKey())).toMatchObject({ status: 'success', fetchStatus: 'idle' }))
    await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey(), refetchType: 'none' })
    const gatheringsOfProject = heldRequest('*/api/projects/7/gatherings')
    const gatheringList = heldRequest('*/api/gatherings')
    server.use(gatheringsOfProject.handler, gatheringList.handler)
    await userEvent.click(retry)
    await gatheringsOfProject.asked()
    await userEvent.click(screen.getByRole('link', { name: 'Gatherings' }))
    await gatheringList.asked()
    gatheringsOfProject.answer(HttpResponse.json({ upcoming: [], pastAndCancelled: [] }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull())
    expect(router.state.location.pathname).toBe('/gatherings')
    gatheringList.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(router.history.length).toBe(2)
  })

  it('keeps the check with its members when a later reload finds no gathering that takes responses', async () => {
    const { router, queryClient } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    server.use(http.get('*/api/projects/7/gatherings', () => HttpResponse.json({ upcoming: [], pastAndCancelled: [] })))
    await act(() => queryClient.refetchQueries({ queryKey: getListProjectGatheringsQueryKey(7) }))
    await waitFor(() => expect(screen.queryByText('Probenwochenende')).toBeNull())
    expect(router.state.location.pathname).toBe('/projects/7/invite')
    expect(screen.getByText('Mia Lorenz')).toBeTruthy()
  })

  it('never ticks an asked member or a member of the line-up and names the asked ones it skipped', async () => {
    openChoice({ asked: [ben, lea] })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    await applyPreselection(/All active members \(5\)/)
    await waitFor(() => expect(statusLine().textContent).toBe('2 applied. 2 asked members stay unticked. 2 of 5 active members selected'))
    expect(box(/Miriam Çelik/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Ben Adler/).getAttribute('aria-checked')).toBe('false')
    expect(box(/Lea Vogel/).getAttribute('aria-checked')).toBe('false')
    expect(deutsch('project-invite-skipped', { count: 2 })).toBe('2 angefragte Mitglieder bleiben ohne Häkchen.')
    expect(deutsch('project-invite-skipped', { count: 1 })).toBe('Ein angefragtes Mitglied bleibt ohne Häkchen.')
  })

  it('counts only the asked members that stay unticked after a tick by hand', async () => {
    openChoice({ asked: [ben, lea] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Adler/ }))
    await applyPreselection(/All active members \(5\)/)
    await waitFor(() => expect(statusLine().textContent).toBe('2 applied. One asked member stays unticked. 3 of 5 active members selected'))
    expect(box(/Ben Adler/).getAttribute('aria-checked')).toBe('true')
  })

  it('names one asked member among the invitees of a gathering', async () => {
    openChoice({ invitees: [ben, mia] })
    await applyPreselection(/Stimmprobe/)
    await waitFor(() => expect(statusLine().textContent).toContain('One asked member stays unticked.'))
    expect(statusLine().textContent).toBe('1 applied. One asked member stays unticked. 1 of 5 active members selected')
  })

  it('offers the line-ups of other projects only', async () => {
    openChoice({ projects: [project(7, 'Weihnachtsoratorium', 1), project(8, 'Passion', 3)] })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    await userEvent.click(screen.getByRole('button', { name: /Apply a preselection/ }))
    const lineUps = screen.getByRole('group', { name: 'Line-up of a project' })
    expect(within(lineUps).getAllByRole('option').map((option) => option.textContent)).toEqual(['Passion (3)'])
    await userEvent.click(within(lineUps).getByRole('option'))
    await waitFor(() => expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('2 applied. 2 of 5 active members selected')
  })

  it('checks two members and three gatherings', async () => {
    const { container } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(box(/Lea Vogel/))
    await continueToCheck()
    expect(screen.getByText('2 members receive an invitation to Weihnachtsoratorium. The mail names these 3 gatherings.')).toBeTruthy()
    const gatherings = screen.getAllByRole('listitem').filter((item) => /Probenwochenende|Generalprobe|Konzert/.test(item.textContent))
    expect(gatherings.map((item) => item.textContent)).toEqual(three.map(({ gathering }) => `${gathering.title}${formatSpan(dayOf(gathering.start), dayOf(gathering.end), 'en')}`))
    expect(gatherings[2]!.textContent).toBe('KonzertFri, December 17, 2027')
    expect(screen.getByRole('button', { name: 'Send 2 invitations' })).toBeTruthy()
    expect(screen.getByText('Mia Lorenz, Lea Vogel')).toBeTruthy()
    expect(screen.getByText('A sent mail cannot be called back.')).toBeTruthy()
    expect(screen.queryByText('These are all active members who are not invited yet.')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-invite-check-count', { count: 2, name: 'Passion' })).toBe('2 Mitglieder bekommen eine Einladung zum Projekt Passion.')
    expect(deutsch('project-invite-check-gatherings', { count: 3 })).toBe('Die Mail nennt diese 3 Treffen.')
  })

  it('checks one member and one gathering', async () => {
    openChoice({ name: 'Passion', upcoming: [three[0]!] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    expect(screen.getByText('One member receives an invitation to Passion. The mail names this gathering.')).toBeTruthy()
    expect(deutsch('project-invite-check-count', { count: 1, name: 'Passion' })).toBe('Ein Mitglied bekommt eine Einladung zum Projekt Passion.')
    expect(deutsch('project-invite-check-gatherings', { count: 1 })).toBe('Die Mail nennt dieses Treffen.')
  })

  it('sends the chosen members, opens the project with a focused success alert and refreshes the gatherings and every project', async () => {
    const sent = recordInvite()
    const { router, queryClient } = openChoice()
    queryClient.setQueryData(['/api/gatherings/5/overview'], { status: 200, data: { rows: [] } })
    queryClient.setQueryData(['/api/projects/8/line-up/4'], { status: 200, data: { gatherings: [] } })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(box(/Lea Vogel/))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    const alert = await screen.findByText('2 members invited.')
    expect(sent).toEqual([{ memberIds: [4, 6] }])
    expect(router.state.location.pathname).toBe('/projects/7')
    await waitFor(() => expect(document.activeElement).toBe(alert.closest('[data-slot="alert"]')))
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(queryClient.getQueryState(['/api/gatherings/5/overview'])?.isInvalidated).toBe(true))
    expect(queryClient.getQueryState(['/api/projects/8/line-up/4'])?.isInvalidated).toBe(true)
  })

  it.each([
    ['a project without an open gathering', () => refusal('project', 'noOpenGathering'), 'No gathering of this project takes responses at the moment.'],
    ['a deleted project', gone, 'This project no longer exists.'],
  ])('keeps the check with every tick and names %s', async (_, answer, text) => {
    openChoice()
    server.use(http.post('*/api/projects/7/invitations', answer))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    expect((await screen.findByText(text)).closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    expect(screen.getByText(/Mia Lorenz/)).toBeTruthy()
  })

  it('keeps the check with every tick when the server sends no usable answer', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    const alert = await screen.findByText('The invitations were not sent. Try again.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Check the invitation' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the choice' }))
    await waitFor(() => expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true'))
    await continueToCheck()
    expect(screen.getByText('The invitations were not sent. Try again.')).toBeTruthy()
  })

  it('keeps the check with its members after a send until the page of the project shows, although the history goes back', async () => {
    recordInvite()
    const { router, queryClient } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    let release!: () => void
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/projects/7', async () => {
        await released
        return HttpResponse.json(project(7, 'Weihnachtsoratorium', 1))
      }),
    )
    const back = vi.spyOn(router.history, 'back')
    await queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(7), refetchType: 'none' })
    const headings = recordHeadings()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(back).toHaveBeenCalledOnce()
    expect(screen.getByText('Mia Lorenz')).toBeTruthy()
    expect(isLocked(screen.getByRole('button', { name: 'Send invitation' }))).toBe(true)
    release()
    await screen.findByText('One member invited.')
    expect(headings).toEqual(['Check the invitation', 'Weihnachtsoratorium'])
  })

  it('returns the focus to "Send invitation" after a failed send', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send invitation' })
    await pressWithFocusOnBody(send)
    expect(await screen.findByText('The invitations were not sent. Try again.')).toBeTruthy()
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
  })

  it('clears the failure of sending once the selection changes', async () => {
    recordInvite(500)
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('The invitations were not sent. Try again.')
    await userEvent.click(screen.getByRole('button', { name: 'Back to the choice' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    expect(screen.queryByText('The invitations were not sent. Try again.')).toBeNull()
  })
  it('ticks an asked member by hand and names the new link in the check', async () => {
    const sent = recordInvite()
    openChoice({ asked: [ben, lea] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Adler/ }))
    expect((await row('Ben Adler')).textContent).toContain('invited again')
    expect((await row('Lea Vogel')).textContent).toContain('asked')
    await userEvent.click(box(/Lea Vogel/))
    await userEvent.click(box(/Mia Lorenz/))
    expect(statusLine().textContent).toBe('3 of 5 active members selected')
    await continueToCheck()
    expect(screen.getByText('3 members receive an invitation to Weihnachtsoratorium. The mail names these 3 gatherings. 2 of them are asked already and receive a new link. Their old link stops working then.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Send 3 invitations' }))
    await screen.findByText('3 members invited.')
    expect(sent).toEqual([{ memberIds: [2, 4, 6] }])
    expect(deutsch('invite-invited-again')).toBe('wird erneut eingeladen')
    expect(deutsch('project-invite-check-asked', { count: 2 })).toBe('2 davon sind schon angefragt und bekommen einen neuen Link. Ihr alter Link funktioniert dann nicht mehr.')
    expect(deutsch('project-invite-check-asked', { count: 1 })).toBe('Eines davon ist schon angefragt und bekommt einen neuen Link. Sein alter Link funktioniert dann nicht mehr.')
  })

  it('ticks asked members through the checkbox in the head and leaves out the line-up', async () => {
    openChoice()
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    await userEvent.click(headBox())
    expect(rowBoxes().map(stateOf)).toEqual(['true', 'true', 'true', 'true'])
    expect(stateOf(headBox())).toBe('true')
    expect((await row('Ben Adler')).textContent).toContain('invited again')
    expect(within(await row('Clara Schumann')).queryByRole('checkbox')).toBeNull()
    expect(statusLine().textContent).toBe('4 of 5 active members selected')
    await userEvent.type(search, 'clara')
    expect(headBox().disabled).toBe(true)
  })

  it('names one asked member among the chosen in its own form', async () => {
    openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Adler/ }))
    await continueToCheck()
    expect(screen.getByText('One member receives an invitation to Weihnachtsoratorium. The mail names these 3 gatherings. One of them is asked already and receives a new link. Their old link stops working then.')).toBeTruthy()
  })

  it('never ticks an asked member through the line-up of another project', async () => {
    openChoice({ projects: [project(8, 'Passion', 3)], asked: [mia] })
    await applyPreselection(/Passion \(3\)/)
    await waitFor(() => expect(statusLine().textContent).toBe('1 applied. One asked member stays unticked. 1 of 5 active members selected'))
    expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('false')
  })
  it('opens from "Invite again" with every active asked member ticked and only them shown', async () => {
    const { router } = openChoice({ asked: [ben, lea, tom] })
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } })
    await userEvent.click(await screen.findByRole('button', { name: 'Asked (3)' }))
    await userEvent.click(screen.getByRole('link', { name: 'Invite again' }))
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    expect(screen.getByRole('radio', { name: 'Selected' }).getAttribute('aria-checked')).toBe('true')
    expect(rowBoxes().map((checkbox) => checkbox.closest('li')!.textContent)).toEqual(['Ben Adlerinvited again', 'Lea Vogelinvited again'])
    expect(statusLine().textContent).toBe('2 of 5 active members selected')
  })

  it('writes no change of the choice to the history and keeps the choice on a reload', async () => {
    const { router } = openChoice({ projects: [project(8, 'Passion', 3)] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Lea Vogel/ }))
    const push = vi.spyOn(router.history, 'push')
    const replace = vi.spyOn(router.history, 'replace')
    await userEvent.click(box(/Ben Adler/))
    await applyPreselection(/Passion \(3\)/)
    await waitFor(() => expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true'))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members by name' }), 'mia')
    expect(push).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
    cleanup()
    renderApp(router.history)
    await waitFor(() => expect(statusLine().textContent).toBe('4 selected, 1 match “mia”'))
    expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true')
  })

  it('keeps a changed choice from "Invite again" on a reload', async () => {
    const { router } = openChoice({ asked: [ben, lea] })
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } })
    await userEvent.click(await screen.findByRole('button', { name: 'Asked (2)' }))
    await userEvent.click(screen.getByRole('link', { name: 'Invite again' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Adler/ }))
    cleanup()
    renderApp(router.history)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 5 active members selected'))
    expect(rowBoxes().map((checkbox) => checkbox.closest('li')!.textContent)).toEqual(['Lea Vogelinvited again'])
  })

  it('keeps a tick removed after "Invite again" on a reload while the session storage refuses writes', async () => {
    refuseBrowserStorage()
    handlers({ asked: [ben, mia] })
    const rendered = renderInBrowser('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Asked (2)' }))
    await userEvent.click(screen.getByRole('link', { name: 'Invite again' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Adler/ }))
    reloadInBrowser(rendered)
    await waitFor(() => expect(statusLine().textContent).toBe('1 of 5 active members selected'))
    await userEvent.click(screen.getByRole('radio', { name: 'All' }))
    expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('true')
    expect(box(/Ben Adler/).getAttribute('aria-checked')).toBe('false')
  })

  it('shows the choice without ticks when going back after a send', async () => {
    const sent = recordInvite()
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(box(/Ben Adler/))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.')
    expect(router.state.location.pathname).toBe('/projects/7')
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
    expect(sent).toEqual([{ memberIds: [2, 4] }])
  })

  it.each(['on the page of the project', 'on another page'])('keeps the choice usable when going back after a second send that ended %s', async (end) => {
    recordInvite()
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    router.history.back()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Lea Vogel/ }))
    await continueToCheck()
    const release = holdInvite()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    const elsewhere = end === 'on another page'
    if (elsewhere) await router.navigate({ to: '/gatherings' })
    release()
    await screen.findByText('One member invited.')
    router.history.go(elsewhere ? -3 : -1)
    await waitFor(() => expect(statusLine().textContent).toBe('0 of 5 active members selected'))
    await userEvent.click(box(/Ben Adler/))
    expect(statusLine().textContent).toBe('1 of 5 active members selected')
    expect(box(/Ben Adler/).getAttribute('aria-checked')).toBe('true')
  })

  it('shows the choice without ticks when going back after a send from "Invite again"', async () => {
    recordInvite()
    const { router } = openChoice({ asked: [ben, lea] })
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } })
    await userEvent.click(await screen.findByRole('button', { name: 'Asked (2)' }))
    await userEvent.click(screen.getByRole('link', { name: 'Invite again' }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.')
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(statusLine().textContent).toBe('0 of 5 active members selected'))
  })

  it('opens the project after a send while "Back" of the browser showed the choice', async () => {
    const release = holdInvite()
    const { router } = openChoice()
    await sendFromProject(router)
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    release()
    await screen.findByText('2 members invited.')
    expect(router.state.location.pathname).toBe('/projects/7')
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
    router.history.back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(router.state.location.state.invited).toBeUndefined()
  })

  it('opens the project after a send while another page is current and keeps the entries before it', async () => {
    const release = holdInvite()
    const { router } = openChoice()
    await sendFromProject(router)
    router.history.go(-2)
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    const before = router.history.location.state.key
    release()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('2 members invited.').closest('[data-arrival-focus]')))
    expect(router.state.location.pathname).toBe('/projects/7')
    router.history.back()
    await waitFor(() => expect(router.history.location.state.key).toBe(before))
    expect(router.state.location.pathname).toBe('/projects/7')
    await waitFor(() => expect(screen.queryByText('2 members invited.')).toBeNull())
    router.history.back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7/invite'))
  })

  it('opens the project after a send when going back does not move the history', async () => {
    recordInvite()
    const { router } = openChoice()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    vi.spyOn(router.history, 'back').mockImplementation(() => {})
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(box(/Ben Adler/))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.', undefined, { timeout: 3000 })
    expect(router.state.location.pathname).toBe('/projects/7')
    expect(screen.queryByText('The invitations were not sent. Try again.')).toBeNull()
  })

  it('shows the choice without ticks when going back lands after the wait of the send', async () => {
    recordInvite()
    const { router } = openChoice()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    const back = router.history.back
    vi.spyOn(router.history, 'back').mockImplementationOnce(() => setTimeout(back, 700))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await userEvent.click(box(/Ben Adler/))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send 2 invitations' }))
    await screen.findByText('2 members invited.', undefined, { timeout: 3000 })
    await screen.findByRole('heading', { level: 1, name: 'Invite members' }, { timeout: 3000 })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
  })

  it('shows the steps without ticks when going back to them after a send that ended on another page', async () => {
    const release = holdInvite()
    const { router } = openChoice()
    await sendFromProject(router)
    await router.navigate({ to: '/gatherings' })
    release()
    await screen.findByText('2 members invited.')
    router.history.back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(router.state.location.search).toEqual({}))
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
    router.history.back()
    await waitFor(() => expect(router.history.location.state.invite?.ticked).toEqual([]))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
  })

  it('shows the steps without ticks when going back to them after a reload that follows a send that ended on another page', async () => {
    const release = holdInvite()
    const { router, unmount } = openChoice()
    await sendFromProject(router)
    await router.navigate({ to: '/gatherings' })
    release()
    await screen.findByText('2 members invited.')
    unmount()
    const reloaded = renderApp(router.history).router
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    reloaded.history.back()
    await waitFor(() => expect(reloaded.state.location.pathname).toBe('/gatherings'))
    reloaded.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(reloaded.state.location.search).toEqual({}))
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([])
  })

  it('marks the members just invited as asked when a reload without session storage brings their ticks back', async () => {
    refuseBrowserStorage()
    const release = holdInvite()
    handlers()
    const rendered = renderInBrowser('/projects/7/invite')
    await sendFromProject(rendered.router)
    await rendered.router.navigate({ to: '/gatherings' })
    release()
    await screen.findByText('2 members invited.')
    handlers({ asked: [ben, mia] })
    const { router } = reloadInBrowser(rendered)
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    router.history.go(-2)
    await screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
    expect(screen.getByText(/2 of them are asked already and receive a new link\./)).toBeTruthy()
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(statusLine().textContent).toBe('2 of 5 active members selected'))
    expect((await row('Mia Lorenz')).textContent).toContain('invited again')
    expect((await row('Ben Adler')).textContent).toContain('invited again')
  })

  it('shows the choice without ticks when going back after a send whose choice changed after "Continue"', async () => {
    recordInvite()
    const { router } = openChoice()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mia Lorenz/ }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the choice' }))
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await userEvent.click(box(/Ben Adler/))
    router.history.forward()
    await screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
    vi.spyOn(router.history, 'back').mockImplementationOnce(() => {})
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.', undefined, { timeout: 3000 })
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(rowBoxes()).toHaveLength(4))
    await waitFor(() => expect(rowBoxes().filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true')).toEqual([]))
  })

  it('keeps an invitation begun after the send when the send ends', async () => {
    const release = holdInvite()
    const { router } = openChoice()
    await sendFromProject(router)
    router.history.go(-2)
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    await router.navigate({ to: '/projects/$projectId/invite', params: { projectId: '7' } })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Lea Vogel/ }))
    release()
    await screen.findByText('2 members invited.')
    expect(router.state.location.pathname).toBe('/projects/7')
    router.history.back()
    await screen.findByRole('heading', { level: 1, name: 'Invite members' })
    await waitFor(() => expect(box(/Lea Vogel/).getAttribute('aria-checked')).toBe('true'))
  })

  it('counts the skipped asked members against the asked members that loaded last', async () => {
    let release!: () => void
    const arrived = new Promise<void>((resolve) => {
      release = resolve
    })
    const { queryClient } = openChoice({ asked: [mia], invitees: [ben, mia] })
    server.use(
      http.get('*/api/gatherings/40/invitations', async () => {
        await arrived
        return HttpResponse.json([ben, mia].map((invitee) => ({ id: 400 + invitee.id, memberId: invitee.id, firstName: invitee.firstName, lastName: invitee.lastName, linkActive: true, notified: true, mail: 'sent' })))
      }),
    )
    await applyPreselection(/Stimmprobe/)
    server.use(http.get('*/api/projects/7/asked', () => HttpResponse.json([mia, ben].map((person) => ({ memberId: person.id, firstName: person.firstName, lastName: person.lastName, active: true, declineCount: 0, mail: 'sent' })))))
    await queryClient.invalidateQueries({ queryKey: ['/api/projects/7/asked'] })
    await waitFor(() => expect((screen.getByText('Ben Adler').closest('li')!).textContent).toContain('asked'))
    release()
    await waitFor(() => expect(statusLine().textContent).toContain('2 asked members stay unticked.'))
    expect(box(/Ben Adler/).getAttribute('aria-checked')).toBe('false')
    expect(box(/Mia Lorenz/).getAttribute('aria-checked')).toBe('false')
  })

  it.each([
    ['an asked member', ben, true],
    ['a first invitation whose cached entry was a 404', mia, false],
  ])('reads the page of %s again after a send', async (_, person, askedBefore) => {
    recordInvite()
    const { router } = openChoice({ asked: askedBefore ? [person] : [] })
    let reads = 0
    let invited = askedBefore
    server.use(
      http.post('*/api/projects/7/invitations', () => {
        invited = true
        return HttpResponse.json({ count: 1 }, { status: 201 })
      }),
      http.get(`*/api/projects/7/line-up/${person.id}`, () => {
        reads += 1
        if (!invited) return new HttpResponse(null, { status: 404 })
        return HttpResponse.json({ memberId: person.id, firstName: person.firstName, lastName: person.lastName, active: true, asked: true, link: { state: 'active', mail: 'waiting' }, gatherings: [], declines: [], notifiable: false, remindable: false })
      }),
    )
    await router.navigate({ to: '/projects/$projectId/members/$memberId', params: { projectId: '7', memberId: String(person.id) } })
    await waitFor(() => expect(reads).toBe(1))
    await router.navigate({ to: '/projects/$projectId/invite', params: { projectId: '7' } })
    await userEvent.click(await screen.findByRole('checkbox', { name: new RegExp(person.firstName) }))
    await continueToCheck()
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    await router.navigate({ to: '/projects/$projectId/members/$memberId', params: { projectId: '7', memberId: String(person.id) } })
    expect(await screen.findByRole('heading', { level: 1, name: `${person.firstName} ${person.lastName} in Weihnachtsoratorium` })).toBeTruthy()
    expect(reads).toBe(2)
  })
})
