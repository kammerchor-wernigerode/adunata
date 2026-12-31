// @vitest-environment jsdom
import { createMemoryHistory, type RouterHistory } from '@tanstack/react-router'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getGetGatheringCountsQueryKey, getGetGatheringQueryKey, getListProjectGatheringsQueryKey, getOverviewQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListLineUpAtMockHandler,
  getListMembersMockHandler,
  getListOrganizersMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringLineUpMember, Member, OverviewRow } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { failedText, failure, gone } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, openQuestion, pressWithFocusOnBody, recordAlerts, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked, labelOf, showSignsAtOnce, spinningControls } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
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
  remindable: false,
  notifiable: true,
  mail: null,
}

const adaRow: OverviewRow = { ...claraRow, invitationId: 40, firstName: 'Ada', lastName: 'Lovelace', linkActive: true, notified: true, remindable: true, notifiable: false, mail: 'failed' }

const emptyTotals = { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
const threeActive = 3
const overviewOf = (rows: OverviewRow[]) => ({ rows, totals: { ...emptyTotals, pending: rows.length }, sections: [], cancellationMails: 0, leftToInvite: threeActive - rows.length })

const inProject: Gathering = { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }

function organizerPage(rows: OverviewRow[] = [adaRow], history?: RouterHistory, gathering = weekend) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetGatheringMockHandler(gathering),
    getListLineUpAtMockHandler([]),
    getListSectionsMockHandler([]),
    getOverviewMockHandler(overviewOf(rows)),
  )
  return renderApp(history ?? '/gatherings/5')
}

const overviewWith = (cancellationMails: number) => ({ ...overviewOf([adaRow]), cancellationMails })
const asking = (description: string) => screen.getByRole('alertdialog', { name: 'Cancel Rehearsal weekend?', description })
const unknown = 'Everyone who has a mail about it is informed by mail.'

async function loadedPage() {
  const page = organizerPage()
  await screen.findByRole('link', { name: 'Invite more members' })
  await waitFor(() => expect(page.queryClient.isFetching()).toBe(0))
  return page
}

async function askWithHeldOverview() {
  const page = await loadedPage()
  const overview = heldRequest('*/api/gatherings/5/overview')
  server.use(overview.handler)
  const question = await openQuestion('Cancel gathering')
  expect(asking(unknown)).toBeTruthy()
  await overview.asked()
  const answerAndSettle = async (response: Response) => {
    overview.answer(response)
    await act(() => page.queryClient.refetchQueries({ queryKey: getGetGatheringQueryKey(5) }))
  }
  return { ...page, overview, question, answerAndSettle }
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

  it('offers no link on an ended gathering', async () => {
    organizerPage([claraRow], undefined, { ...weekend, begun: true, ended: true })
    expect(await screen.findByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
    expect(screen.queryByText('Every active member is invited.')).toBeNull()
  })

  it.each([
    ['in no project', weekend, [adaRow, claraRow], () => screen.findByRole('link', { name: 'Invite more members' })],
    ['in a project', inProject, [], () => screen.findByRole('heading', { level: 2, name: 'Nobody at this gathering yet' })],
  ])('asks for neither the members nor the invitations of a gathering %s', async (_, gathering, rows, shown) => {
    const requests = recordRequests(server)
    const { queryClient } = organizerPage(rows, undefined, gathering)
    await shown()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(requests).toContain('GET /api/gatherings/5/overview')
    expect(requests).not.toContain('GET /api/members')
    expect(requests).not.toContain('GET /api/gatherings/5/invitations')
  })

  it('says every active member is invited and offers no link', async () => {
    organizerPage([adaRow, claraRow, { ...claraRow, invitationId: 42, firstName: 'Johannes', lastName: 'Brahms' }])
    expect(await screen.findByText('Every active member is invited.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
  })

  it('offers no link on a cancelled gathering', async () => {
    organizerPage([claraRow], undefined, { ...weekend, cancelled: true })
    expect(await screen.findByText('Cancelled')).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Invitations' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
  })

  it('keeps the message after an action on a gathering that was cancelled without invitations', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { invited: 1 })
    organizerPage([], history, { ...weekend, cancelled: true })
    expect(await screen.findByText('Nobody is at this gathering.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Invitations' })).toBeTruthy()
    expect(screen.getByText('One member invited.')).toBeTruthy()
  })

  it('moves the focus to "Cancelled" and leaves the section out after the cancellation of a gathering without invitations', async () => {
    server.use(http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 204 })))
    organizerPage([])
    await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })
    const question = await openQuestion('Cancel gathering')
    server.use(getGetGatheringMockHandler({ ...weekend, cancelled: true }))
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel gathering' }))
    const statement = await screen.findByText('Cancelled')
    await waitFor(() => expect(document.activeElement).toBe(statement))
    expect(await screen.findByText('Nobody is at this gathering.')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2, name: /invited|Invitations/ })).toBeNull()
  })

  it('shows the invited members as a success alert that takes the focus on arrival', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { invited: 12 })
    organizerPage([adaRow], history)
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
    await confirmQuestion('Cancel gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it('asks before it cancels the gathering and then leads to "Cancelled"', async () => {
    let cancelled = false
    server.use(
      http.post('*/api/gatherings/5/cancellation', () => {
        cancelled = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { queryClient } = organizerPage()
    queryClient.setQueryData(getListProjectGatheringsQueryKey(7), { status: 200, data: { upcoming: [], pastAndCancelled: [] }, headers: new Headers() })
    queryClient.setQueryData(getGetGatheringCountsQueryKey(5), { status: 200, data: pendingInvitations(0), headers: new Headers() })
    await screen.findByRole('heading', { level: 2, name: 'Invitations' })
    await openQuestion('Cancel gathering')
    expect(screen.getByRole('button', { name: 'Cancel gathering', hidden: true, expanded: true })).toBeTruthy()
    await closeQuestion()
    expect(cancelled).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel gathering' })))
    server.use(http.get('*/api/gatherings/5', () => HttpResponse.json({ ...weekend, cancelled })))
    await confirmQuestion('Cancel gathering')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(cancelled).toBe(true)
    const statement = await screen.findByText('Cancelled')
    await waitFor(() => expect(document.activeElement).toBe(statement))
    expect(deutsch('gathering-cancelled')).toBe('Abgesagt')
    expect(deutsch('gathering-cancel-title', { title: 'Probe' })).toBe('Probe absagen?')
    await waitFor(() => expect(queryClient.getQueryState(getListProjectGatheringsQueryKey(7))?.isInvalidated).toBe(true))
    expect(queryClient.getQueryState(getGetGatheringCountsQueryKey(5))?.isInvalidated).toBe(true)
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

  describe('number of mails in the question before a cancellation', () => {
    it.each([
      [12, '12 members get the cancellation mail.'],
      [1, 'One member gets the cancellation mail.'],
      [0, ''],
    ])('announces the mail although the page holds an old 0, then names %i members as "%s"', async (cancellationMails, description) => {
      const { overview } = await askWithHeldOverview()
      expect(deutsch('line-up-cancel-consequence')).toBe('Alle, die eine Mail dazu haben, werden per Mail informiert.')
      overview.answer(HttpResponse.json(overviewWith(cancellationMails)))
      await waitFor(() => expect(asking(description)).toBeTruthy())
    })

    it('follows the number of its own request when the page has not loaded its overview', async () => {
      const answers: ((response: Response) => void)[] = []
      const { queryClient } = organizerPage()
      server.use(http.get('*/api/gatherings/5/overview', () => new Promise<Response>((resolve) => answers.push(resolve))))
      await waitFor(() => expect(answers).toHaveLength(1))
      await openQuestion('Cancel gathering')
      await waitFor(() => expect(answers).toHaveLength(2))
      const [answerPage, answerQuestion] = answers
      answerPage!(HttpResponse.json(overviewWith(11)))
      await waitFor(() => expect(queryClient.getQueryData(getOverviewQueryKey(5))).toMatchObject({ data: { cancellationMails: 11 } }))
      await act(resultRendered)
      expect(asking(unknown)).toBeTruthy()
      answerQuestion!(HttpResponse.json(overviewWith(12)))
      await waitFor(() => expect(asking('12 members get the cancellation mail.')).toBeTruthy())
    })

    it.each([
      ['gets no answer', () => HttpResponse.error()],
      ['is refused', () => new HttpResponse(null, { status: 500 })],
      ['gets an empty answer', () => new HttpResponse(null, { status: 200 })],
    ])('keeps the general sentence when the request of the question %s', async (_, failed) => {
      const { answerAndSettle } = await askWithHeldOverview()
      await answerAndSettle(failed())
      expect(asking(unknown)).toBeTruthy()
    })

    it('keeps its number when the page loads its overview again', async () => {
      const { overview, queryClient } = await askWithHeldOverview()
      overview.answer(HttpResponse.json(overviewWith(12)))
      await waitFor(() => expect(asking('12 members get the cancellation mail.')).toBeTruthy())
      server.use(getOverviewMockHandler(overviewWith(11)))
      await act(() => queryClient.refetchQueries({ queryKey: getOverviewQueryKey(5) }))
      expect(asking('12 members get the cancellation mail.')).toBeTruthy()
    })

    it('keeps the general sentence when the number arrives after the confirmation', async () => {
      const { answerAndSettle, question } = await askWithHeldOverview()
      const cancellation = heldRequest('*/api/gatherings/5/cancellation', 'post')
      server.use(cancellation.handler)
      await userEvent.click(within(question).getByRole('button', { name: 'Cancel gathering' }))
      await cancellation.asked()
      await answerAndSettle(HttpResponse.json(overviewWith(0)))
      expect(asking(unknown)).toBeTruthy()
    })
  })

  it('keeps the question open when cancelling fails', async () => {
    server.use(http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 500 })))
    organizerPage()
    await screen.findByRole('heading', { level: 2, name: 'Invitations' })
    await expectFailureInQuestion('Cancel gathering')
    expect(screen.getByRole('alertdialog', { name: 'Cancel Rehearsal weekend?' })).toBeTruthy()
  })

  it('keeps the question open when the gathering is cancelled behind it and leads from "Back" to "Cancelled"', async () => {
    const { queryClient } = organizerPage()
    await openQuestion('Cancel gathering')
    server.use(getGetGatheringMockHandler({ ...weekend, cancelled: true }))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5'] }))
    const statement = await screen.findByText('Cancelled')
    expect(screen.getByRole('alertdialog', { name: 'Cancel Rehearsal weekend?' })).toBeTruthy()
    await closeQuestion()
    expect(screen.queryByRole('button', { name: 'Cancel gathering' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(statement))
  })

  it.each([
    ['cancelled', { cancelled: true }, () => screen.findByText('Cancelled')],
    ['ended', { ended: true }, () => screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })],
  ])('closes the question without an error when the gathering is %s meanwhile', async (_, change, focused) => {
    organizerPage()
    const question = await openQuestion('Cancel gathering')
    server.use(
      http.post('*/api/gatherings/5/cancellation', () => HttpResponse.json({ errors: [] }, { status: 422 })),
      getGetGatheringMockHandler({ ...weekend, ...change }),
    )
    const requests = recordRequests(server)
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel gathering' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    const target = await focused()
    await waitFor(() => expect(document.activeElement).toBe(target))
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
    expect(requests).toContain('GET /api/gatherings/5/overview')
  })

  it('closes the question when the organizer moves to another gathering', async () => {
    const { router } = organizerPage([adaRow], createMemoryHistory({ initialEntries: ['/gatherings/6', '/gatherings/5'], initialIndex: 1 }))
    server.use(http.get('*/api/gatherings/6', () => HttpResponse.json({ ...weekend, id: 6, title: 'Concert' })))
    await openQuestion('Cancel gathering')
    act(() => router.history.back())
    expect(await screen.findByRole('heading', { level: 1, name: 'Concert' })).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

function takenOut(invitationId: number, firstName: string, lastName: string, sectionId: number | null = null): GatheringLineUpMember {
  return { invitationId, memberId: invitationId, firstName, lastName, sectionId, active: true, status: 'pending', notified: false, takenOut: true }
}

/** Serves the line-up at the gathering with the given members taken out and takes them back one by one, as the server does. */
function withTakenOut(members: GatheringLineUpMember[]) {
  let left = members
  const takenBack: unknown[] = []
  server.use(
    getListSectionsMockHandler([{ id: 1, name: 'Soprano' }]),
    http.get('*/api/gatherings/5/line-up', () => HttpResponse.json(left)),
    http.post('*/api/gatherings/5/line-up', async ({ request }) => {
      const body = (await request.json()) as { takeBack: number[] }
      takenBack.push(body)
      left = left.filter((member) => !body.takeBack.includes(member.invitationId))
      return HttpResponse.json({ takenOff: 0, takenBack: 1 })
    }),
  )
  return takenBack
}

describe('gathering in a project', () => {
  const inTwo: Partial<Gathering> = { projectIds: [7, 8], projects: [{ id: 8, name: 'Passion' }, { id: 7, name: 'Weihnachtsoratorium' }] }

  function projectPage(gathering: Gathering = inProject, rows: OverviewRow[] = [claraRow], history?: RouterHistory) {
    return organizerPage(rows, history, gathering)
  }

  it('names the section "At this gathering" and leads to the line-up instead of inviting', async () => {
    const { container } = projectPage()
    const heading = await screen.findByRole('heading', { level: 2, name: 'At this gathering' })
    const section = heading.closest('section')!
    const add = await within(section).findByRole('link', { name: 'Set line-up' })
    expect(add.getAttribute('data-variant')).toBe('outline')
    expect(add.getAttribute('href')).toBe('/projects/7/line-up?gathering=5')
    expect(add.compareDocumentPosition(within(section).getByRole('button', { name: 'Cancel gathering' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Invite/ })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-at-gathering')).toBe('An diesem Treffen')
    expect(deutsch('line-up-set')).toBe('Mitwirkende festlegen')
  })

  it.each([
    ['cancelled', { ...inProject, cancelled: true }],
    ['ended', { ...inProject, begun: true, ended: true }],
  ])('offers no way into the line-up of the project for a %s gathering', async (_, gathering) => {
    projectPage(gathering)
    await screen.findByRole('heading', { level: 2, name: 'At this gathering' })
    await screen.findByRole('link', { name: 'Clara Schumann' })
    expect(screen.queryByRole('link', { name: /Set line-up/ })).toBeNull()
  })

  it('offers one link per project for a gathering in two projects', async () => {
    projectPage({ ...inProject, ...inTwo })
    const first = await screen.findByRole('link', { name: 'Set line-up of Weihnachtsoratorium' })
    const second = screen.getByRole('link', { name: 'Set line-up of Passion' })
    expect(first.getAttribute('href')).toBe('/projects/7/line-up?gathering=5')
    expect(second.getAttribute('href')).toBe('/projects/8/line-up?gathering=5')
    expect(first.className).toContain('whitespace-normal')
    expect(deutsch('line-up-set-of', { name: 'Passion' })).toBe('Mitwirkende im Projekt Passion festlegen')
  })

  it('shows a gathering without members with the way to the project', async () => {
    const { container, switchTo } = projectPage(inProject, [])
    expect(await screen.findByRole('heading', { level: 2, name: 'Nobody at this gathering yet' })).toBeTruthy()
    const sentence = await screen.findByText('Whoever is in the line-up of Weihnachtsoratorium stands here.')
    const project = screen.getByRole('link', { name: 'To the project' })
    expect(project.getAttribute('href')).toBe('/projects/7')
    expect(project.getAttribute('data-variant')).toBe('default')
    expect(screen.getByRole('link', { name: 'Set line-up' }).getAttribute('data-variant')).toBe('outline')
    expect(screen.queryByRole('region', { name: 'Responses' })).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-nobody-title')).toBe('Noch niemand an diesem Treffen')
    expect(deutsch('line-up-to-project')).toBe('Zum Projekt')
    switchTo('de')
    expect(sentence.textContent).toBe('Wer im Projekt Weihnachtsoratorium mitwirkt, steht hier.')
  })

  it('names both projects of a gathering without members', async () => {
    const { switchTo } = projectPage({ ...inProject, ...inTwo }, [])
    const sentence = await screen.findByText('Whoever is in the line-up of Passion and Weihnachtsoratorium stands here.')
    const section = within(sentence.closest('section')!)
    expect(section.getByRole('link', { name: 'Weihnachtsoratorium' }).getAttribute('href')).toBe('/projects/7')
    expect(section.getByRole('link', { name: 'Passion' }).getAttribute('href')).toBe('/projects/8')
    expect(screen.getAllByRole('link').filter((link) => link.getAttribute('data-variant') === 'default')).toEqual([])
    expect(section.getByRole('link', { name: 'Set line-up of Weihnachtsoratorium' })).toBeTruthy()
    expect(section.getByRole('link', { name: 'Set line-up of Passion' })).toBeTruthy()
    expect(section.queryByRole('link', { name: 'To the project' })).toBeNull()
    switchTo('de')
    expect(sentence.textContent).toBe('Wer in den Projekten Passion und Weihnachtsoratorium mitwirkt, steht hier.')
  })

  it('names the saved line-up on arrival from the page "Set line-up"', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { lineUpSaved: { joined: 2, removed: 0 } })
    projectPage(inProject, [claraRow], history)
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
    expect(within(await screen.findByRole('link', { name: 'Clara Schumann' }).then((link) => link.closest('li')!)).getByText('not notified yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Notify line-up (1)' })).toBeTruthy()
  })

  it('offers to set the line-up at this gathering', async () => {
    projectPage()
    const edit = await screen.findByRole('link', { name: 'Set the line-up at this gathering' })
    expect(edit.getAttribute('href')).toBe('/gatherings/5/line-up')
    expect(edit.getAttribute('data-variant')).toBe('outline')
    expect(edit.compareDocumentPosition(screen.getByRole('link', { name: 'Set line-up' })) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(deutsch('taken-out-set')).toBe('Mitwirkende an diesem Treffen festlegen')
  })

  it.each([
    ['cancelled', { ...inProject, cancelled: true }],
    ['ended', { ...inProject, begun: true, ended: true }],
  ])('offers neither the line-up at a %s gathering nor the members taken out', async (_, gathering) => {
    projectPage(gathering)
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    await screen.findByRole('link', { name: 'Clara Schumann' })
    expect(screen.queryByRole('link', { name: 'Set the line-up at this gathering' })).toBeNull()
    expect(screen.queryByRole('heading', { name: /Taken out/ })).toBeNull()
  })

  it('makes no claim about invitations after the cancellation of a gathering whose members are all taken out', async () => {
    server.use(http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 204 })))
    projectPage(inProject, [])
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    await screen.findByRole('heading', { name: 'Taken out (1)' })
    const question = await openQuestion('Cancel gathering')
    server.use(getGetGatheringMockHandler({ ...inProject, cancelled: true }))
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel gathering' }))
    await screen.findByText('Cancelled')
    expect((await screen.findByText(/^Nobody (was invited|is at this gathering)\.$/)).textContent).toBe('Nobody is at this gathering.')
    expect(screen.queryByRole('heading', { name: /Taken out/ })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'At this gathering' })).toBeNull()
  })

  it('lists the members taken out with their section and "Take back"', async () => {
    const { container } = projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler'), takenOut(43, 'Clara', 'Grün', 1)])
    const heading = await screen.findByRole('heading', { level: 3, name: 'Taken out (2)' })
    const rows = within(heading.parentElement!).getAllByRole('listitem')
    expect(rows.map(labelOf)).toEqual(['Ben AdlerTake back', 'Clara GrünSopranoTake back'])
    const button = within(rows[1]!).getByRole('button', { name: 'Take back Clara Grün' })
    expect(labelOf(button)).toBe('Take back')
    expect(button.getAttribute('data-variant')).toBe('outline')
    expect(within(rows[1]!).getByText('Soprano').className).toContain('text-muted-foreground')
    expect(await violations(container)).toEqual([])
    expect(deutsch('taken-out-list', { count: 2 })).toBe('Herausgenommen (2)')
    expect(deutsch('taken-out-take-back')).toBe('Wieder aufnehmen')
    expect(deutsch('taken-out-take-back-name', { name: 'Clara Grün' })).toBe('Clara Grün wieder aufnehmen')
  })

  it('shows no list while nobody is taken out', async () => {
    projectPage()
    await screen.findByRole('link', { name: 'Set the line-up at this gathering' })
    expect(screen.queryByRole('heading', { name: /Taken out/ })).toBeNull()
  })

  it('takes one of two back and moves the focus to the list', async () => {
    projectPage()
    const takenBack = withTakenOut([takenOut(42, 'Ben', 'Adler'), takenOut(43, 'Clara', 'Grün', 1)])
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Clara Grün' }))
    const notice = await screen.findByText('Clara Grün stands at this gathering again, not notified yet.')
    expect(notice.closest('[role="status"]')).toBeTruthy()
    expect(takenBack).toEqual([{ takeBack: [43] }])
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'Taken out (1)' })).toBe(document.activeElement))
    expect(screen.queryByRole('button', { name: 'Take back Clara Grün' })).toBeNull()
    expect(deutsch('taken-out-taken-back', { name: 'Clara Grün' })).toBe('Clara Grün steht wieder an diesem Treffen, noch nicht benachrichtigt.')
  })

  describe('while a request runs', () => {
    showSignsAtOnce()

    it('shows the sign on the pressed "Take back" and disables the other one', async () => {
      projectPage()
      withTakenOut([takenOut(42, 'Ben', 'Adler'), takenOut(43, 'Clara', 'Grün', 1)])
      const request = heldRequest('*/api/gatherings/5/line-up', 'post')
      server.use(request.handler)
      const pressed = await screen.findByRole('button', { name: 'Take back Clara Grün' })
      await userEvent.click(pressed)
      await waitFor(() => expect(spinningControls()).toEqual([pressed]))
      expect(screen.getByRole('button', { name: 'Take back Ben Adler' }).matches(':disabled')).toBe(true)
      await request.asked()
      request.answer(new HttpResponse(null, { status: 500 }))
      await waitFor(() => expect(spinningControls()).toEqual([]))
    })
  })

  it('moves the focus to the heading of the section after the last one', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Ben Adler' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Taken out/ })).toBeNull())
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'At this gathering' })).toBe(document.activeElement))
  })

  it('names nobody back when the server took nobody back', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    server.use(http.post('*/api/gatherings/5/line-up', () => HttpResponse.json({ takenOff: 0, takenBack: 0 })))
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Ben Adler' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'Taken out (1)' })).toBe(document.activeElement))
    expect(screen.queryByText(/stands at this gathering again/)).toBeNull()
  })

  it('keeps the row and names a failed take back', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Ben Adler' }))
    const error = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Take back Ben Adler' })).toBeTruthy()
  })

  it('says that the gathering no longer exists after a take back', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    server.use(http.post('*/api/gatherings/5/line-up', gone))
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Ben Adler' }))
    expect(await screen.findByText('This gathering no longer exists.')).toBeTruthy()
  })

  it('opens the sign-in page without an alert or a check of the session when "Take back" shows the end of the session', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 401 })))
    const takeBack = await screen.findByRole('button', { name: 'Take back Ben Adler' })
    const session = heldRequest('*/api/session')
    server.use(session.handler)
    const alerts = recordAlerts()
    await userEvent.click(takeBack)
    expect(await screen.findByText('Your last change is not saved.')).toBeTruthy()
    expect([...alerts]).toEqual([])
  })

  it('states a take back in the language chosen afterwards', async () => {
    const { switchTo } = projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Ben Adler' }))
    await screen.findByText('Ben Adler stands at this gathering again, not notified yet.')
    switchTo('de')
    expect(screen.getByText(deutsch('taken-out-taken-back', { name: 'Ben Adler' }))).toBeTruthy()
  })

  it('returns the focus to "Take back" after a failed take back', async () => {
    projectPage()
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    const takeBack = await screen.findByRole<HTMLButtonElement>('button', { name: 'Take back Ben Adler' })
    await pressWithFocusOnBody(takeBack)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(takeBack)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(takeBack))
  })

  it('offers the line-up and the members taken out when everyone is taken out', async () => {
    projectPage(inProject, [])
    withTakenOut([takenOut(42, 'Ben', 'Adler')])
    expect(await screen.findByRole('heading', { level: 2, name: 'Nobody at this gathering yet' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Set the line-up at this gathering' })).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 3, name: 'Taken out (1)' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Responses' })).toBeNull()
  })

  it('keeps the notice when the first member taken back ends "Nobody at this gathering yet"', async () => {
    projectPage(inProject, [])
    withTakenOut([takenOut(42, 'Ben', 'Adler'), takenOut(43, 'Clara', 'Grün', 1)])
    server.use(
      http.post('*/api/gatherings/5/line-up', () => {
        server.use(getOverviewMockHandler(overviewOf([claraRow])), http.get('*/api/gatherings/5/line-up', () => HttpResponse.json([takenOut(42, 'Ben', 'Adler')])))
        return HttpResponse.json({ takenOff: 0, takenBack: 1 })
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Take back Clara Grün' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'At this gathering' })).toBeTruthy()
    expect((await screen.findByText('Clara Grün stands at this gathering again, not notified yet.')).closest('[role="status"]')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'Taken out (1)' })).toBe(document.activeElement))
  })

  it('names the saved line-up at this gathering on arrival', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/5', { gatheringLineUpSaved: { takenOff: 2, takenBack: 2 } })
    projectPage(inProject, [claraRow], history)
    const alert = await screen.findByText('2 members of the line-up taken out. 2 are back at this gathering, not notified yet.')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
  })
})

const failOverview = () => server.use(http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })))

describe('counts after a change on another page while the overview fails', () => {
  it.each([
    ['reminds a pending member once the deadline is extended', { ...weekend, deadlinePassed: true }, weekend, { ...adaRow, remindable: false }, ['Remind one member']],
    ['reminds no inactive member once the gathering joined a project', weekend, inProject, { ...adaRow, active: false }, []],
  ])('%s', async (_, before, after, row, buttons) => {
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(0)), getListProjectsMockHandler([]), getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    organizerPage([row], undefined, before)
    await userEvent.click(await screen.findByRole('link', { name: 'Edit gathering' }))
    const save = await screen.findByRole('button', { name: 'Save' })
    server.use(http.put('*/api/gatherings/5', () => HttpResponse.json(after)), getGetGatheringMockHandler(after))
    failOverview()
    await userEvent.click(save)
    await screen.findByRole('region', { name: 'Responses' })
    expect(screen.queryAllByRole('button', { name: /^Remind/ }).map(labelOf)).toEqual(buttons)
  })

  async function openMemberForm(form: string, members: Member[]) {
    server.use(getListMembersMockHandler(members), getListOrganizersMockHandler([ada.id]))
    const page = organizerPage([adaRow, claraRow, { ...claraRow, invitationId: 42, firstName: 'Johannes', lastName: 'Brahms', active: false }])
    await screen.findByText('Every active member is invited.')
    await act(() => page.router.navigate({ to: form }))
    await screen.findByLabelText('First name')
    failOverview()
    return page
  }

  it('offers to invite a member who was added since, also a namesake of an invited one', async () => {
    const { router } = await openMemberForm('/members/new', [ada])
    server.use(http.post('*/api/members', () => HttpResponse.json({ ...ada, id: 4 }, { status: 201 })))
    await userEvent.type(screen.getByLabelText('First name'), 'Ada')
    await userEvent.type(screen.getByLabelText('Last name'), 'Lovelace')
    await userEvent.type(screen.getByLabelText('Mail address'), 'ada.l@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await screen.findByRole('region', { name: 'Responses' })
    expect(screen.queryByText('Every active member is invited.')).toBeNull()
    expect(screen.getByRole('link', { name: 'Invite more members' })).toBeTruthy()
  })

  it.each([
    ['offers to invite a member without an invitation', 'Emilie', 'Mayer', true],
    ['offers nothing for a member with an invitation', 'Johannes', 'Brahms', false],
  ])('%s who became active since', async (_, firstName, lastName, offered) => {
    const inactive: Member = { ...ada, id: 3, firstName, lastName, active: false }
    const { router } = await openMemberForm('/members/3', [ada, inactive])
    server.use(http.put('*/api/members/3', () => HttpResponse.json({ ...inactive, active: true })))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Active' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await screen.findByRole('region', { name: 'Responses' })
    expect(screen.queryAllByRole('link', { name: 'Invite more members' })).toHaveLength(offered ? 1 : 0)
  })

  it('counts a member who became active only once when the role fails and the organizer saves again', async () => {
    const inactive: Member = { ...ada, id: 3, firstName: 'Emilie', lastName: 'Mayer', active: false }
    const { router, queryClient } = await openMemberForm('/members/3', [ada, inactive])
    server.use(
      http.put('*/api/members/3', () => HttpResponse.json({ ...inactive, active: true })),
      http.put('*/api/organizers/3', failure, { once: true }),
      http.put('*/api/organizers/3', () => new HttpResponse(null, { status: 204 })),
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Active' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Organizer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText(failedText)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(queryClient.getQueryData(getOverviewQueryKey(5))).toMatchObject({ data: { leftToInvite: 1 } })
  })
})
