// @vitest-environment jsdom
import { createMemoryHistory, type RouterHistory } from '@tanstack/react-router'
import { screen, waitFor } from '@testing-library/react'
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
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel gathering' }))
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
