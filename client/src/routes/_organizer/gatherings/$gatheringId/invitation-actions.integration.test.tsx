// @vitest-environment jsdom
import { createMemoryHistory, type RouterHistory } from '@tanstack/react-router'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListProjectGatheringsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, Invitation, Member, OverviewRow, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }
const clara: Member = { ...ada, id: 2, firstName: 'Clara', lastName: 'Schumann', mail: 'clara@example.org', organizer: false }
const johannes: Member = { ...ada, id: 3, firstName: 'Johannes', lastName: 'Brahms', mail: 'jb@example.org', organizer: false }
const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  description: null,
  firstDay: '2027-03-12',
  lastDay: '2027-03-14',
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  invited: false,
  invitationCount: 0,
}
const adaInvited: Invitation = { id: 40, memberId: 1, firstName: 'Ada', lastName: 'Lovelace', linkActive: true, notified: true, mail: 'failed' }

function organizerPage(invitations: Invitation[] = [adaInvited], history?: RouterHistory, gathering = weekend) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetGatheringMockHandler(gathering),
    getListMembersMockHandler([ada, clara, johannes]),
    getListInvitationsMockHandler(invitations),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [] }),
  )
  return renderApp(history ?? '/gatherings/5')
}

describe('invitation actions', () => {
  it('offers to invite more members while an active member is not invited', async () => {
    const { container } = organizerPage()
    const link = await screen.findByRole('link', { name: 'Invite more members' })
    expect(link.getAttribute('href')).toBe('/gatherings/5/invite')
    expect(link.getAttribute('data-variant')).toBe('outline')
    expect(screen.queryByRole('button', { name: /invite/i })).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('says every active member is invited and offers no link', async () => {
    organizerPage([adaInvited, { ...adaInvited, id: 41, memberId: 2 }, { ...adaInvited, id: 42, memberId: 3 }])
    expect(await screen.findByText('Every active member is invited.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
  })

  it('offers no link on a cancelled gathering', async () => {
    organizerPage([adaInvited], undefined, { ...weekend, cancelled: true })
    expect(await screen.findByText('Cancelled')).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 2, name: 'Invitations' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
  })

  it('shows the invited members as a success alert that takes the focus on arrival', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { invited: 12 })
    organizerPage([adaInvited], history)
    const alert = await screen.findByText('12 members invited.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
  })

  it('sends an organizer whose session ended to the sign-in page when an action fails', async () => {
    let expired = false
    server.use(http.post('*/api/gatherings/5/cancellation', () => {
      expired = true
      return new HttpResponse(null, { status: 401 })
    }))
    const { router } = organizerPage()
    server.use(http.get('*/api/session', () => (expired ? new HttpResponse(null, { status: 401 }) : HttpResponse.json(ada))))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel gathering' })[0]!)
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it('asks before it cancels the gathering', async () => {
    let cancelled = false
    server.use(
      http.post('*/api/gatherings/5/cancellation', () => {
        cancelled = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { queryClient } = organizerPage()
    queryClient.setQueryData(getListProjectGatheringsQueryKey(7), { status: 200, data: { upcoming: [], pastAndCancelled: [] } })
    await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel gathering' }))
    expect(screen.getByText('Cancel Rehearsal weekend and inform every invited member by mail?')).toBeTruthy()
    expect(cancelled).toBe(false)
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel gathering' })[0]!)
    await waitFor(() => expect(cancelled).toBe(true))
    await waitFor(() => expect(queryClient.getQueryState(getListProjectGatheringsQueryKey(7))?.isInvalidated).toBe(true))
  })

  it('shows a gathering without invitations as nobody invited yet, without summary', async () => {
    const { container } = organizerPage([])
    expect(await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })).toBeTruthy()
    expect(screen.getByText('Invite members. Each receives a mail with a personal link.')).toBeTruthy()
    const link = await screen.findByRole('link', { name: 'Invite members' })
    expect(link.getAttribute('data-variant')).toBe('default')
    expect(screen.queryByRole('button', { name: /^Invite/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Responses' })).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('names only members with a mail while the overview has not loaded and keeps that question', async () => {
    const answers: ((response: Response) => void)[] = []
    organizerPage()
    server.use(http.get('*/api/gatherings/5/overview', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    const soft = 'Cancel Rehearsal weekend and inform everyone who has a mail about it by mail?'
    expect(screen.getByText(soft)).toBeTruthy()
    answers[0]!(HttpResponse.json({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [] }))
    await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })
    expect(screen.getByText(soft)).toBeTruthy()
  })

  it('names only members with a mail when the overview fails to load', async () => {
    organizerPage()
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.error()))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    expect(screen.getByText('Cancel Rehearsal weekend and inform everyone who has a mail about it by mail?')).toBeTruthy()
  })

  it('keeps the confirmation and shows an error alert when cancelling fails', async () => {
    server.use(http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 500 })))
    organizerPage()
    await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel gathering' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel gathering' })[0]!)
    await waitFor(() => expect(screen.getByText('Something went wrong. Try again.')).toBeTruthy())
    expect(screen.getByText('Something went wrong. Try again.').closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByText('Cancel Rehearsal weekend and inform every invited member by mail?')).toBeTruthy()
  })
})

describe('gathering in a project', () => {
  const oratorio: Project = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2027-03-12', lastDay: '2027-03-14', gatheringCount: 1, past: false }
  const passion: Project = { ...oratorio, id: 8, name: 'Passion' }
  const inProject: Gathering = { ...weekend, projectIds: [7], invited: true, invitationCount: 1 }
  const claraRow: OverviewRow = {
    invitationId: 41,
    firstName: 'Clara',
    lastName: 'Schumann',
    status: 'pending',
    arrival: null,
    departure: null,
    beds: null,
    bedCount: null,
    comment: null,
    changedBy: null,
    changedAt: null,
    outsideSpan: false,
    linkActive: false,
    notified: false,
    active: true,
    mail: null,
  }
  const totals = { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }

  function projectPage(gathering: Gathering = inProject, rows: OverviewRow[] = [claraRow], history?: RouterHistory) {
    server.use(getListProjectsMockHandler([passion, oratorio]))
    const rendered = organizerPage([], history, gathering)
    server.use(getOverviewMockHandler({ rows, totals: { ...totals, pending: rows.length }, sections: [] }))
    return rendered
  }

  it('names the section "At this gathering" and leads to the line-up instead of inviting', async () => {
    const { container } = projectPage()
    const heading = await screen.findByRole('heading', { level: 2, name: 'At this gathering' })
    const section = heading.closest('section')!
    const add = await within(section).findByRole('link', { name: 'Add member' })
    expect(add.getAttribute('data-variant')).toBe('outline')
    expect(add.getAttribute('href')).toBe('/projects/7/line-up?gathering=5')
    expect(add.compareDocumentPosition(within(section).getByRole('button', { name: 'Cancel gathering' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-at-gathering')).toBe('An diesem Treffen')
    expect(deutsch('line-up-add-member')).toBe('Mitglied hinzufügen')
  })

  it.each([
    ['cancelled', { ...inProject, cancelled: true }],
    ['ended', { ...inProject, begun: true, ended: true }],
  ])('offers no way to add a member to a %s gathering', async (_, gathering) => {
    projectPage(gathering)
    await screen.findByRole('heading', { level: 2, name: 'At this gathering' })
    await screen.findByRole('link', { name: 'Clara Schumann' })
    expect(screen.queryByRole('link', { name: /Add member/ })).toBeNull()
  })

  it('offers one link per project for a gathering in two projects', async () => {
    projectPage({ ...inProject, projectIds: [7, 8] })
    const first = await screen.findByRole('link', { name: 'Add member to Weihnachtsoratorium' })
    const second = screen.getByRole('link', { name: 'Add member to Passion' })
    expect(first.getAttribute('href')).toBe('/projects/7/line-up?gathering=5')
    expect(second.getAttribute('href')).toBe('/projects/8/line-up?gathering=5')
    expect(first.className).toContain('whitespace-normal')
    expect(deutsch('line-up-add-member-to', { name: 'Passion' })).toBe('Mitglied zu Passion hinzufügen')
  })

  it('shows a gathering without members with the way to the project', async () => {
    const { container } = projectPage(inProject, [])
    expect(await screen.findByRole('heading', { level: 2, name: 'Nobody at this gathering yet' })).toBeTruthy()
    expect(await screen.findByText('Whoever is in the line-up of Weihnachtsoratorium stands here.')).toBeTruthy()
    const project = screen.getByRole('link', { name: 'To the project' })
    expect(project.getAttribute('href')).toBe('/projects/7')
    expect(project.getAttribute('data-variant')).toBe('default')
    expect(screen.getByRole('link', { name: 'Add member' }).getAttribute('data-variant')).toBe('outline')
    expect(screen.queryByRole('region', { name: 'Responses' })).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-nobody-title')).toBe('Noch niemand an diesem Treffen')
    expect(deutsch('line-up-nobody-text', { names: 'Weihnachtsoratorium' })).toBe('Wer in Weihnachtsoratorium mitwirkt, steht hier.')
    expect(deutsch('line-up-to-project')).toBe('Zum Projekt')
  })

  it('names both projects of a gathering without members', async () => {
    projectPage({ ...inProject, projectIds: [7, 8] }, [])
    expect(await screen.findByText('Whoever is in the line-up of Passion and Weihnachtsoratorium stands here.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Weihnachtsoratorium' }).getAttribute('href')).toBe('/projects/7')
    expect(screen.getByRole('link', { name: 'Passion' }).getAttribute('href')).toBe('/projects/8')
    expect(screen.getAllByRole('link').filter((link) => link.getAttribute('data-variant') === 'default')).toEqual([])
    expect(screen.getByRole('link', { name: 'Add member to Weihnachtsoratorium' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add member to Passion' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'To the project' })).toBeNull()
  })

  it('asks before it informs everyone who has a mail', async () => {
    projectPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    expect(screen.getByText('Cancel Rehearsal weekend and inform everyone who has a mail about it by mail?')).toBeTruthy()
    expect(deutsch('line-up-cancel-confirm', { title: 'Probe' })).toBe('Probe absagen und alle, die eine Mail dazu haben, per Mail informieren?')
  })

  it('asks for everyone who has a mail when a gathering that left its project keeps a member not notified', async () => {
    projectPage({ ...inProject, projectIds: [] })
    await screen.findByRole('link', { name: 'Clara Schumann' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel gathering' }))
    expect(screen.getByText('Cancel Rehearsal weekend and inform everyone who has a mail about it by mail?')).toBeTruthy()
  })

  it('names a failed load of the projects and loads them again', async () => {
    let fails = true
    projectPage()
    server.use(http.get('*/api/projects', () => (fails ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([oratorio]))))
    const section = (await screen.findByRole('heading', { level: 2, name: 'At this gathering' })).closest('section')!
    expect(await within(section).findByText('Something went wrong. Try again.')).toBeTruthy()
    expect(within(section).queryByRole('link', { name: /Add member/ })).toBeNull()
    fails = false
    await userEvent.click(within(section).getByRole('button', { name: 'Try again' }))
    expect(await within(section).findByRole('link', { name: 'Add member' })).toBeTruthy()
  })

  it('names the saved line-up on arrival from the page "Edit line-up"', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { lineUpSaved: 2 })
    projectPage(inProject, [claraRow], history)
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
    expect(within(await screen.findByRole('link', { name: 'Clara Schumann' }).then((link) => link.closest('li')!)).getByText('not notified yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Notify one member' })).toBeTruthy()
  })
})
