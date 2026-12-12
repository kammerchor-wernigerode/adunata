// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { OverviewRow } from '@/api/generated/model'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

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
      invited: false,
      invitationCount: 0,
    }),
    getOverviewMockHandler({
      rows: [sophie],
      sections: [],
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
})
