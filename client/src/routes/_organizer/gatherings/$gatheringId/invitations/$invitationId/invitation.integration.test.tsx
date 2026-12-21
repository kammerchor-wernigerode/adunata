// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringLineUpMember, OverviewRow } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { pressWithFocusOnBody, renderApp, violations, withdrawWarning } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const sophie: OverviewRow = {
  invitationId: 40,
  firstName: 'Sophie',
  lastName: 'Graf',
  status: 'pending',
  arrival: null,
  departure: null,
  beds: null,
  bedCount: null,
  comment: null,
  changedBy: null,
  changedAt: null,
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  mail: 'failed',
}

function invitationPage() {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }),
    getGetGatheringMockHandler({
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
      projects: [],
      invited: false,
      invitationCount: 0,
    }),
    getOverviewMockHandler({
      rows: [sophie],
      sections: [],
      cancellationMails: 0,
      totals: { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
    }),
  )
  return renderApp('/gatherings/5/invitations/40')
}

describe('invitation page for organizers', () => {
  it('enters a response for the member', async () => {
    let sent: unknown = null
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>
        sent = body
        return HttpResponse.json(body)
      }),
    )
    const { container } = invitationPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const notice = await screen.findByText('Response of Sophie Graf saved.')
    expect(notice.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    expect(notice.closest('[role="status"]')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'No' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('button', { name: 'Save response' })).toBeTruthy()
    expect(sent).toEqual({ status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null })
    expect(await violations(container)).toEqual([])
  })

  it('returns the focus to "Save response" after a failed save', async () => {
    server.use(http.put('*/api/invitations/40/response', () => new HttpResponse(null, { status: 500 })))
    invitationPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save response' })
    await pressWithFocusOnBody(save)
    const alert = await screen.findByText('Something went wrong. Try again.')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(save.disabled).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('enters a search for a ride for the member', async () => {
    let sent: unknown = null
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>
        sent = body
        return HttpResponse.json(body)
      }),
    )
    invitationPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Yes' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    expect(screen.getByRole('radio', { name: 'Yes, by car' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'No car' })).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Looking for a ride' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Response of Sophie Graf saved.')).toBeTruthy()
    expect(sent).toMatchObject({ status: 'accepted', car: 'ride', freeSeats: null })
  })

  it('resends and revokes the personal link', async () => {
    const calls: string[] = []
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        calls.push('resend')
        return new HttpResponse(null, { status: 204 })
      }),
      http.post('*/api/invitations/40/revocation', () => {
        calls.push('revoke')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    invitationPage()
    expect(await screen.findByText(/mail failed/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }))
    const resent = await screen.findByText('New link resent to Sophie.')
    expect(resent.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await userEvent.click(screen.getByRole('button', { name: 'Revoke link' }))
    await waitFor(() => expect(calls).toEqual(['resend', 'revoke']))
    expect(await screen.findByText('Link of Sophie revoked.')).toBeTruthy()
  })

  it.each([
    ['Resend', 'resend'],
    ['Revoke link', 'revocation'],
  ])('returns the focus to "%s" after a failed request', async (name, endpoint) => {
    server.use(http.post(`*/api/invitations/40/${endpoint}`, () => new HttpResponse(null, { status: 500 })))
    invitationPage()
    const button = await screen.findByRole<HTMLButtonElement>('button', { name })
    await pressWithFocusOnBody(button)
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    await waitFor(() => expect(button.disabled).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(button))
  })

  it('leaves the focus on a link the organizer moved to while "Resend" ran', async () => {
    const answers: ((response: Response) => void)[] = []
    server.use(http.post('*/api/invitations/40/resend', () => new Promise<Response>((resolve) => answers.push(resolve))))
    invitationPage()
    const resend = await screen.findByRole<HTMLButtonElement>('button', { name: 'Resend' })
    await pressWithFocusOnBody(resend)
    await waitFor(() => expect(answers).toHaveLength(1))
    const link = screen.getByRole('link', { name: 'Rehearsal weekend' })
    act(() => link.focus())
    answers[0]!(new HttpResponse(null, { status: 500 }))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    await waitFor(() => expect(resend.disabled).toBe(false))
    expect(document.activeElement).toBe(link)
  })
})

/** Serves the overview with the one row the function gives at the time of each request. */
function serveRow(row: () => OverviewRow) {
  server.use(
    http.get('*/api/gatherings/5/overview', () =>
      HttpResponse.json({
        rows: [row()],
        sections: [],
        totals: { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
      }),
    ),
  )
}

describe('invitation that is not notified', () => {
  const waiting: OverviewRow = { ...sophie, linkActive: false, notified: false, mail: null }

  it('says so in place of the state of the link and offers no revocation', async () => {
    const { container } = invitationPage()
    serveRow(() => waiting)
    const heading = await screen.findByRole('heading', { level: 2, name: 'Personal link' })
    const section = heading.closest('section')!
    await waitFor(() => expect(within(section).getByText('not notified yet')).toBeTruthy())
    expect(within(section).getByRole('button', { name: 'Resend' })).toBeTruthy()
    expect(within(section).queryByRole('button', { name: 'Revoke link' })).toBeNull()
    expect(within(section).queryByText(/link revoked/)).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('makes the member notified with "Resend"', async () => {
    let resent = false
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        resent = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    invitationPage()
    serveRow(() => (resent ? { ...waiting, linkActive: true, notified: true, mail: 'waiting' } : waiting))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Personal link' })).closest('section')!
    await waitFor(() => expect(within(section).getByText('not notified yet')).toBeTruthy())
    await userEvent.click(within(section).getByRole('button', { name: 'Resend' }))
    expect(await within(section).findByText('link works, mail waits')).toBeTruthy()
    expect(within(section).getByRole('button', { name: 'Revoke link' })).toBeTruthy()
  })

  it('keeps the member not notified after an answer on behalf of the member', async () => {
    let answered = false
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => {
        answered = true
        return HttpResponse.json(await request.json())
      }),
    )
    invitationPage()
    serveRow(() => (answered ? { ...waiting, status: 'declined' } : waiting))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Response of Sophie Graf saved.')).toBeTruthy()
    const section = screen.getByRole('heading', { level: 2, name: 'Personal link' }).closest('section')!
    expect(within(section).getByText('not notified yet')).toBeTruthy()
  })
})

async function pressTakeOff() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Take off this gathering: Clara Grün' }))
  return user
}

describe('section "This gathering"', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const clara: OverviewRow = { ...sophie, invitationId: 41, firstName: 'Clara', lastName: 'Grün', status: 'accepted', notified: true, mail: 'sent' }
  const inProject: Gathering = {
    id: 5,
    title: 'Probe',
    places: ['Drübeck Abbey'],
    description: null,
    firstDay: '2027-03-12',
    lastDay: '2027-03-14',
    cancelled: false,
    deadlinePassed: false,
    begun: false,
    ended: false,
    projectIds: [7],
    projects: [{ id: 7, name: 'Weihnachtsoratorium' }],
    invited: true,
    invitationCount: 1,
  }
  const inLineUp: GatheringLineUpMember = { invitationId: 41, memberId: 2, firstName: 'Clara', lastName: 'Grün', sectionId: null, active: true, status: 'accepted', notified: true, takenOut: false }
  const totals = { accepted: 1, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }

  /** Serves the page of Clara's invitation at Probe and the overview it opens, and records each change of the line-up at the gathering. */
  function serve({ gathering = inProject, row = clara, lineUp = [inLineUp] }: { gathering?: Gathering; row?: OverviewRow; lineUp?: GatheringLineUpMember[] } = {}) {
    const changes: unknown[] = []
    let taken = false
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }),
      getGetGatheringMockHandler(gathering),
      getListInvitationsMockHandler([]),
      getListSectionsMockHandler([]),
      http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: taken ? [] : [row], sections: [], totals: taken ? { ...totals, accepted: 0 } : totals })),
      http.get('*/api/gatherings/5/line-up', () => HttpResponse.json(taken ? lineUp.map((member) => ({ ...member, takenOut: true, status: 'pending' })) : lineUp)),
      http.post('*/api/gatherings/5/line-up', async ({ request }) => {
        changes.push(await request.json())
        taken = true
        return HttpResponse.json({ takenOff: 1, takenBack: 0 })
      }),
    )
    return { changes, ...renderApp('/gatherings/5/invitations/41') }
  }

  it('follows "Personal link" with the sentence and the button', async () => {
    const { container } = serve()
    const heading = await screen.findByRole('heading', { level: 2, name: 'This gathering' })
    const section = heading.closest('section')!
    expect(within(section).getByText('The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up.')).toBeTruthy()
    const button = within(section).getByRole('button', { name: 'Take off this gathering: Clara Grün' })
    expect(button.textContent).toBe('Take off this gathering')
    expect(button.getAttribute('data-variant')).toBe('outline')
    const link = screen.getByRole('heading', { level: 2, name: 'Personal link' })
    expect(link.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('taken-out-section')).toBe('Dieses Treffen')
    expect(deutsch('taken-out-consequence', { name: 'Clara Grün' })).toBe('Die Antwort verfällt und der Link zu diesem Treffen gilt nicht mehr. Clara Grün wirkt weiter im Projekt mit.')
    expect(deutsch('taken-out-take-off')).toBe('Von diesem Treffen nehmen')
    expect(deutsch('taken-out-take-off-name', { name: 'Clara Grün' })).toBe('Clara Grün von diesem Treffen nehmen')
  })

  it.each([
    ['a gathering in no project', { gathering: { ...inProject, projectIds: [], projects: [] } }],
    ['a cancelled gathering', { gathering: { ...inProject, cancelled: true } }],
    ['an ended gathering', { gathering: { ...inProject, begun: true, ended: true } }],
    ['a member outside the line-up', { lineUp: [] }],
  ])('is missing for %s', async (_, options) => {
    serve(options)
    await screen.findByRole('heading', { level: 1, name: 'Invitation of Clara Grün' })
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.queryByRole('heading', { level: 2, name: 'This gathering' })).toBeNull()
  })

  it('sends the page of a taken out invitation to the overview', async () => {
    const { router } = serve({ row: { ...clara, invitationId: 99 } })
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
  })

  it('names a member taken back as not notified without the state of an earlier mail', async () => {
    serve({ row: { ...clara, status: 'pending', notified: false, linkActive: false, mail: 'sent' } })
    const section = (await screen.findByRole('heading', { level: 2, name: 'Personal link' })).closest('section')!
    expect(within(section).getByText('not notified yet').textContent).toBe('not notified yet')
  })

  it('offers to withdraw instead of asking', async () => {
    const { changes } = serve()
    await pressTakeOff()
    const undo = screen.getByRole('button', { name: 'Withdraw removal' })
    expect(undo.querySelector('[aria-hidden="true"]')!.textContent).toBe('(10)')
    expect(undo.getAttribute('data-variant')).toBe('outline')
    expect(document.activeElement).toBe(undo)
    expect(screen.getByRole('button', { name: 'Pause the time' })).toBeTruthy()
    const status = screen.getAllByRole('status').find((region) => region.querySelector('[data-variant="warning"]'))!
    expect(status.textContent).toBe('Clara Grün will be taken off this gathering shortly. Press the button again to withdraw it. The overview of the gathering opens afterwards.')
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(changes).toEqual([])
    expect(deutsch('taken-out-take-off-pending', { name: 'Clara Grün' })).toBe(
      'Clara Grün wird gleich von diesem Treffen genommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Übersicht des Treffens.',
    )
  })

  it('says while the time stands that nothing happens', async () => {
    serve()
    const user = await pressTakeOff()
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    expect(withdrawWarning()).toBe('Clara Grün is not taken off this gathering while the time stands still. Press the button again to withdraw it. The overview of the gathering opens afterwards.')
    await user.click(screen.getByRole('button', { name: 'Let the time run' }))
    expect(withdrawWarning()).toBe('Clara Grün will be taken off this gathering shortly. Press the button again to withdraw it. The overview of the gathering opens afterwards.')
    expect(deutsch('taken-out-take-off-paused', { name: 'Clara Grün' })).toBe(
      'Clara Grün wird nicht von diesem Treffen genommen, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Übersicht des Treffens.',
    )
  })
  it('withdraws taking off', async () => {
    const { changes } = serve()
    const user = await pressTakeOff()
    await user.click(screen.getByRole('button', { name: 'Withdraw removal' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(changes).toEqual([])
    expect(screen.getByText('Clara Grün stays at Probe.').closest('[role="status"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Take off this gathering: Clara Grün' }).textContent).toBe('Take off this gathering')
    expect(deutsch('taken-out-take-off-withdrawn', { name: 'Clara Grün', title: 'Probe' })).toBe('Clara Grün steht weiter an Probe.')
  })

  it('takes off after ten seconds and opens the overview with the notice in focus', async () => {
    const { changes, router } = serve()
    await pressTakeOff()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([{ takeOff: [41] }])
    const alert = await screen.findByText('Clara Grün was taken off this gathering.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(await screen.findByRole('heading', { level: 3, name: 'Taken out (1)' })).toBeTruthy()
    expect(deutsch('taken-out-taken-off', { name: 'Clara Grün' })).toBe('Clara Grün ist von diesem Treffen genommen.')
  })

  it('names nobody taken off when the server took nobody off', async () => {
    const { router } = serve()
    server.use(http.post('*/api/gatherings/5/line-up', () => HttpResponse.json({ takenOff: 0, takenBack: 0 })))
    await pressTakeOff()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await screen.findByRole('heading', { level: 2, name: 'At this gathering' })
    expect(screen.queryByText(/was taken off this gathering/)).toBeNull()
  })

  it('names a failed take off and keeps the member', async () => {
    const { router } = serve()
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    await pressTakeOff()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/gatherings/5/invitations/41')
    await userEvent.click(screen.getByRole('button', { name: 'Take off this gathering: Clara Grün' }))
    expect(screen.queryByText('Something went wrong. Try again.')).toBeNull()
  })
})
