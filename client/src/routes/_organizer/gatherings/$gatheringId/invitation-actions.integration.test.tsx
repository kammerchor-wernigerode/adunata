// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, Invitation, Member } from '@/api/generated/model'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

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
}
const adaInvited: Invitation = { id: 40, memberId: 1, firstName: 'Ada', lastName: 'Lovelace', linkActive: true, mail: 'failed' }

function organizerPage(invitations: Invitation[] = [adaInvited]) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetGatheringMockHandler(weekend),
    getListMembersMockHandler([ada, clara, johannes]),
    getListInvitationsMockHandler(invitations),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [] }),
  )
  return renderApp('/gatherings/5')
}

describe('invitation actions', () => {
  it('invites every active member who is not invited yet', async () => {
    let body: unknown = null
    server.use(
      http.post('*/api/gatherings/5/invitations', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ count: 2 }, { status: 201 })
      }),
    )
    const { container } = organizerPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Invite all 2 active members not invited yet' }))
    expect(body).toEqual({})
    expect(await screen.findByText('2 members invited.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('invites a chosen member', async () => {
    let body: unknown = null
    server.use(
      http.post('*/api/gatherings/5/invitations', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ count: 1 }, { status: 201 })
      }),
    )
    organizerPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Choose members to invite' }))
    await userEvent.click(screen.getByLabelText('Schumann, Clara'))
    await userEvent.click(screen.getByRole('button', { name: 'Invite one chosen member' }))
    await waitFor(() => expect(body).toEqual({ memberIds: [2] }))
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
    organizerPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    expect(screen.getByText('Cancel Rehearsal weekend and inform every invited member by mail?')).toBeTruthy()
    expect(cancelled).toBe(false)
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel gathering' })[0]!)
    await waitFor(() => expect(cancelled).toBe(true))
  })

  it('shows a gathering without invitations as nobody invited yet, without summary', async () => {
    const { container } = organizerPage([])
    expect(await screen.findByRole('heading', { level: 2, name: 'Nobody invited yet' })).toBeTruthy()
    expect(screen.getByText('Invite members. Each receives a mail with a personal link.')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Invite all 3 active members not invited yet' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Choose members to invite' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Responses' })).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('shows an error alert next to the action when inviting fails', async () => {
    server.use(http.post('*/api/gatherings/5/invitations', () => new HttpResponse(null, { status: 500 })))
    organizerPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Invite all 2 active members not invited yet' }))
    const alert = screen.getAllByRole('alert').find((element) => element.closest('section'))!
    await waitFor(() => expect(alert.textContent).toBe('Something went wrong. Try again.'))
    expect(alert.querySelector('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
  })

  it('keeps the confirmation and shows an error alert when cancelling fails', async () => {
    server.use(http.post('*/api/gatherings/5/cancellation', () => new HttpResponse(null, { status: 500 })))
    organizerPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel gathering' })[0]!)
    await waitFor(() => expect(screen.getByText('Something went wrong. Try again.')).toBeTruthy())
    expect(screen.getByText('Something went wrong. Try again.').closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByText('Cancel Rehearsal weekend and inform every invited member by mail?')).toBeTruthy()
  })
})
