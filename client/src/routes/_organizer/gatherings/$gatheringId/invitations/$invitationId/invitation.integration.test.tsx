// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListLineUpAtQueryOptions, getReadSettingsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListMembersMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringLineUpMember, InstanceSettings, OverviewRow } from '@/api/generated/model'
import { createBundle, formatMessage, type Locale } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { gone, refusal } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, focusedHeading, openQuestion, pressSkipLink, pressWithFocusOnBody, recordAlerts, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked, labelOf, showSignsAtOnce, spinningControls } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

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
  remindable: true,
  notifiable: false,
  mail: 'failed',
}

const settingsWith = (timeZone: string): InstanceSettings => ({ settings: [{ key: 'localization.time-zone', value: timeZone, source: 'operator' }], mailPasswordSet: true })

function invitationPage({ row = sophie, locale, gathering }: { row?: OverviewRow; locale?: Locale; gathering?: Partial<Gathering> } = {}) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringMockHandler({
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
      ...gathering,
    }),
    getOverviewMockHandler({
      rows: [row],
      sections: [],
      cancellationMails: 0,
      leftToInvite: 0,
      totals: { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
    }),
    getListInvitationsMockHandler([]),
    getListSectionsMockHandler([]),
    getListMembersMockHandler([]),
    getReadSettingsMockHandler(settingsWith('Asia/Kathmandu')),
  )
  return renderApp('/gatherings/5/invitations/40', locale)
}

const declinedByMember: OverviewRow = { ...sophie, status: 'declined', remindable: false, changedBy: 'member', changedAt: '2026-12-16T17:04:00Z' }

describe('invitation page for organizers', () => {
  it.each([
    ['member', 'en', 'changed by the member on Dec 16, 2026, 22:49'],
    ['organizer', 'en', 'changed by an organizer on Dec 16, 2026, 22:49'],
    ['member', 'de', 'vom Mitglied geändert am 16.12.2026, 22:49'],
  ] as const)('shows a change by the %s in the time zone of the instance in the language "%s"', async (changedBy, locale, text) => {
    invitationPage({ row: { ...declinedByMember, changedBy }, locale })
    const change = await screen.findByText(/changed by|geändert/)
    expect(change.textContent).toBe(text)
  })

  it.each([
    ['when the settings do not load', new HttpResponse(null, { status: 500 })],
    ['in a time zone that the browser does not know', HttpResponse.json(settingsWith('Europe/Atlantis'))],
  ])('leaves out the last change %s', async (_, settings) => {
    const { queryClient } = invitationPage({ row: declinedByMember })
    server.use(http.get('*/api/settings', () => settings.clone()))
    expect((await screen.findByRole('radio', { name: 'No' })).getAttribute('aria-checked')).toBe('true')
    await waitFor(() => expect(queryClient.getQueryState(getReadSettingsQueryKey())?.status).toMatch(/error|success/))
    await act(resultRendered)
    expect(screen.getByRole('button', { name: 'Save response' })).toBeTruthy()
    expect(screen.queryByText(/changed by/)).toBeNull()
  })

  it('shows the response before the settings arrive and adds the last change after them', async () => {
    const settings = heldRequest('*/api/settings')
    invitationPage({ row: declinedByMember })
    server.use(settings.handler)
    expect(await screen.findByRole('radio', { name: 'No' })).toBeTruthy()
    expect(screen.queryByText(/changed by/)).toBeNull()
    await settings.asked()
    settings.answer(HttpResponse.json(settingsWith('Asia/Kathmandu')))
    expect(await screen.findByText(/changed by the member/)).toBeTruthy()
  })

  it('holds back the times until the time zone of the instance is known', async () => {
    const settings = heldRequest('*/api/settings')
    const kathmandu = 'Asia/Kathmandu'
    invitationPage({ gathering: { start: { dateTime: '2027-03-12T18:00:00+05:45', timeZone: kathmandu }, end: { dateTime: '2027-03-14T15:00:00+05:45', timeZone: kathmandu } } })
    server.use(settings.handler)
    const heading = await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })
    await userEvent.click(screen.getByRole('radio', { name: 'Yes' }))
    expect(screen.queryByText(/March 12/)).toBeNull()
    expect(screen.queryByText(/Kathmandu time/)).toBeNull()
    await settings.asked()
    settings.answer(HttpResponse.json(settingsWith(kathmandu)))
    await waitFor(() => expect(heading.nextElementSibling?.textContent.replaceAll(/\s/g, ' ')).toBe('Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00'))
    expect(screen.queryByText(/Kathmandu time/)).toBeNull()
  })

  it('keeps the last change when a later request for the settings fails', async () => {
    const { queryClient } = invitationPage({ row: declinedByMember })
    await screen.findByText(/changed by the member/)
    server.use(http.get('*/api/settings', () => HttpResponse.error()))
    await act(() => queryClient.refetchQueries({ queryKey: getReadSettingsQueryKey() }))
    expect(queryClient.getQueryState(getReadSettingsQueryKey())?.status).toBe('error')
    expect(screen.getByText(/changed by the member/)).toBeTruthy()
  })

  it('keeps the last change of a page opened again while the settings answer with an error', async () => {
    const { queryClient, router } = invitationPage({ row: declinedByMember })
    await screen.findByText(/changed by the member/)
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    queryClient.setQueryData(getReadSettingsQueryKey(), queryClient.getQueryData(getReadSettingsQueryKey()), { updatedAt: 0 })
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invitations/$invitationId', params: { gatheringId: '5', invitationId: '40' } }))
    await screen.findByRole('radio', { name: 'No' })
    await act(resultRendered)
    expect(screen.getByText(/changed by the member/)).toBeTruthy()
  })

  it('stays usable when a line-up that the gathering does not need has failed', async () => {
    const { queryClient } = invitationPage()
    await screen.findByRole('radio', { name: 'Yes' })
    await act(() => queryClient.prefetchQuery(getListLineUpAtQueryOptions(5)))
    await act(resultRendered)
    expect(queryClient.getQueryData(getListLineUpAtQueryOptions(5).queryKey)?.status).toBe(404)
    expect(screen.getByRole('radio', { name: 'Yes' })).toBeTruthy()
  })

  it('asks for the settings again on a page opened again after an error', async () => {
    const { queryClient, router } = invitationPage({ row: declinedByMember })
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    await screen.findByRole('radio', { name: 'No' })
    await waitFor(() => expect(queryClient.getQueryState(getReadSettingsQueryKey())?.status).toBe('error'))
    expect(screen.queryByText(/changed by/)).toBeNull()
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    server.use(getReadSettingsMockHandler(settingsWith('Asia/Kathmandu')))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invitations/$invitationId', params: { gatheringId: '5', invitationId: '40' } }))
    expect(await screen.findByText(/changed by the member/)).toBeTruthy()
  })

  it.each([
    ['en', 'Invitation of Sophie Graf', 'Fri, March 12 – Sun, March 14, 2027'],
    ['de', 'Einladung von Sophie Graf', 'Fr., 12. – So., 14. März 2027'],
  ] as const)('shows the days below the main heading and no second link to the gathering in the language "%s"', async (locale, name, days) => {
    invitationPage({ locale })
    const heading = await screen.findByRole('heading', { level: 1, name })
    expect(heading.nextElementSibling?.textContent.replaceAll(/\s/g, ' ')).toBe(days)
    expect(within(screen.getByRole('main')).queryByRole('link', { name: 'Rehearsal weekend' })).toBeNull()
  })

  it.each([
    ['en', 'Invitation of Sophie Graf', 'Fri, March 12, 2027'],
    ['de', 'Einladung von Sophie Graf', 'Fr., 12. März 2027'],
  ] as const)('shows the day of a one-day gathering once in the language "%s"', async (locale, name, day) => {
    invitationPage({ locale, gathering: { start: { date: '2027-03-12' }, end: { date: '2027-03-12' } } })
    const heading = await screen.findByRole('heading', { level: 1, name })
    expect(heading.nextElementSibling?.textContent.replaceAll(/\s/g, ' ')).toBe(day)
  })

  it.each([
    ['a cancelled', { cancelled: true }],
    ['an ended', { begun: true, ended: true }],
  ])('shows the days of %s gathering', async (_, gathering) => {
    invitationPage({ gathering })
    const heading = await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })
    expect(heading.nextElementSibling?.textContent.replaceAll(/\s/g, ' ')).toBe('Fri, March 12 – Sun, March 14, 2027')
  })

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

  it('shows the saved response beside its notice when the overview does not load again', async () => {
    invitationPage()
    await screen.findByRole('radio', { name: 'No' })
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => HttpResponse.json((await request.json()) as Record<string, unknown>)),
      http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })),
    )
    await userEvent.click(screen.getByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Response of Sophie Graf saved.')).toBeTruthy()
    expect(screen.getByText(/changed by an organizer/).previousElementSibling?.textContent).toBe('Declined')
  })

  it('loads the summary again on the page of the gathering when the overview failed after the save', async () => {
    invitationPage()
    await screen.findByRole('radio', { name: 'No' })
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => HttpResponse.json((await request.json()) as Record<string, unknown>)),
      http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })),
    )
    await userEvent.click(screen.getByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await screen.findByText('Response of Sophie Graf saved.')
    server.use(
      getOverviewMockHandler({
        rows: [{ ...sophie, status: 'declined', remindable: false, changedBy: 'organizer', changedAt: '2026-12-16T17:04:00Z' }],
        sections: [],
        cancellationMails: 0,
        leftToInvite: 0,
        totals: { accepted: 0, tentative: 0, declined: 1, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
      }),
    )
    await userEvent.click(screen.getAllByRole('link', { name: 'Rehearsal weekend' })[0]!)
    expect(await screen.findByRole('heading', { level: 2, name: '1 of 1 have answered' })).toBeTruthy()
  })

  it('no longer counts the member for the reminder on the page of the gathering while the overview fails after the save', async () => {
    invitationPage()
    await screen.findByRole('radio', { name: 'No' })
    server.use(
      http.put('*/api/invitations/40/response', async ({ request }) => HttpResponse.json((await request.json()) as Record<string, unknown>)),
      http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })),
    )
    await userEvent.click(screen.getByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await screen.findByText('Response of Sophie Graf saved.')
    await userEvent.click(screen.getAllByRole('link', { name: 'Rehearsal weekend' })[0]!)
    expect(await screen.findByRole('region', { name: 'Responses' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Remind/ })).toBeNull()
  })

  const revoked: OverviewRow = { ...sophie, linkActive: false, remindable: false, mail: 'sent' }

  it.each([
    ['a pending member', revoked, {}, ['Remind one member']],
    ['a member not notified before', { ...revoked, notified: false, notifiable: true }, {}, ['Remind one member']],
    ['an inactive member in a project', { ...revoked, active: false }, { projectIds: [7], projects: [{ id: 7, name: 'Oratorio' }] }, []],
    ['a member with an answer', { ...revoked, status: 'accepted' as const }, {}, []],
  ])('counts for the reminder only who gets it after a resend to %s while the overview fails', async (_, row, gathering, buttons) => {
    server.use(getListLineUpAtMockHandler([]))
    invitationPage({ row, gathering })
    await screen.findByRole('button', { name: 'Send invitation' })
    server.use(
      http.post('*/api/invitations/40/resend', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })),
    )
    await confirmQuestion('Send invitation')
    await screen.findByText('New link resent to Sophie.')
    await userEvent.click(screen.getAllByRole('link', { name: 'Rehearsal weekend' })[0]!)
    await screen.findByRole('region', { name: 'Responses' })
    expect(screen.queryAllByRole('button', { name: /^(Remind|Notify)/ }).map(labelOf)).toEqual(buttons)
  })

  it('no longer counts the member for the reminder after the link was revoked while the overview fails', async () => {
    invitationPage()
    const revoke = await screen.findByRole('button', { name: 'Revoke link' })
    server.use(
      http.post('*/api/invitations/40/revocation', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/gatherings/5/overview', () => new HttpResponse(null, { status: 500 })),
    )
    await userEvent.click(revoke)
    await screen.findByText('Link of Sophie revoked.')
    expect(screen.queryByRole('button', { name: 'Revoke link' })).toBeNull()
    await userEvent.click(screen.getAllByRole('link', { name: 'Rehearsal weekend' })[0]!)
    await screen.findByRole('region', { name: 'Responses' })
    expect(screen.queryByRole('button', { name: /^Remind/ })).toBeNull()
  })

  it('says that the link is revoked while the overview has no answer yet', async () => {
    invitationPage()
    const revoke = await screen.findByRole('button', { name: 'Revoke link' })
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(http.post('*/api/invitations/40/revocation', () => new HttpResponse(null, { status: 204 })), overview.handler)
    await userEvent.click(revoke)
    await overview.asked()
    await act(resultRendered)
    expect(screen.queryByText('Link of Sophie revoked.')).toBeTruthy()
    overview.answer(new HttpResponse(null, { status: 500 }))
  })

  it('returns the focus to "Save response" after a failed save', async () => {
    server.use(http.put('*/api/invitations/40/response', () => new HttpResponse(null, { status: 500 })))
    invitationPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save response' })
    await pressWithFocusOnBody(save)
    const alert = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('moves the focus to the first missing answer when the main area had it before "Save response"', async () => {
    invitationPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'Yes' }))
    await pressSkipLink()
    fireEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(screen.getByRole('radiogroup', { name: 'Overnight stay' }).contains(document.activeElement)).toBe(true))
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
    await confirmQuestion('Send invitation')
    const resent = await screen.findByText('New link resent to Sophie.')
    expect(resent.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation' })))
    await userEvent.click(screen.getByRole('button', { name: 'Revoke link' }))
    await waitFor(() => expect(calls).toEqual(['resend', 'revoke']))
    expect(await screen.findByText('Link of Sophie revoked.')).toBeTruthy()
  })

  it.each([
    ['a working link', {}, ' The mail holds a new link. The old link stops working then.'],
    ['a revoked link', { linkActive: false }, ''],
    ['no mail so far', { linkActive: false, notified: false, mail: null }, ''],
  ])('asks before it sends the invitation to a member with %s', async (_, changes, link) => {
    let requests = 0
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        requests += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )
    invitationPage({ row: { ...sophie, ...changes } })
    await openQuestion('Send invitation')
    const description = `Sophie Graf gets a mail with the invitation to Rehearsal weekend.${link}`
    expect(screen.getByRole('alertdialog', { name: 'Send invitation to Sophie Graf?', description })).toBeTruthy()
    await closeQuestion()
    expect(requests).toBe(0)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation' })))
  })

  it('keeps the region of the notice in reach of a screen reader while the question hides the page', async () => {
    server.use(http.post('*/api/invitations/40/resend', () => new HttpResponse(null, { status: 204 })))
    invitationPage()
    await openQuestion('Send invitation')
    const link = screen.getByRole('region', { name: 'Personal link', hidden: true })
    expect(within(link).getByRole('heading', { hidden: true }).closest('[aria-hidden="true"]')).toBeTruthy()
    const region = within(link).getByRole('status')
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(region.textContent).toBe('New link resent to Sophie.'))
  })

  it('closes the question when the history leads straight to another invitation', async () => {
    const { router } = invitationPage()
    server.use(
      getOverviewMockHandler({
        rows: [sophie, { ...sophie, invitationId: 41, firstName: 'Emil', lastName: 'Petersen' }],
        sections: [],
        cancellationMails: 0,
        leftToInvite: 0,
        totals: { accepted: 0, tentative: 0, declined: 0, pending: 2, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
      }),
    )
    await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await act(() => router.navigate({ to: '/gatherings/$gatheringId/invitations/$invitationId', params: { gatheringId: '5', invitationId: '41' } }))
    await openQuestion('Send invitation')
    act(() => router.history.go(-2))
    expect(await screen.findByRole('heading', { level: 1, name: 'Invitation of Sophie Graf' })).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('sends nothing after Escape and returns the focus to "Send invitation"', async () => {
    const requests = recordRequests(server)
    invitationPage()
    await openQuestion('Send invitation')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation' })))
    expect(requests).not.toContain('POST /api/invitations/40/resend')
  })

  it('names a failed send in the question alone', async () => {
    server.use(http.post('*/api/invitations/40/resend', () => new HttpResponse(null, { status: 500 })))
    invitationPage()
    await expectFailureInQuestion('Send invitation')
    await closeQuestion()
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('returns the focus to "Revoke link" after a failed request', async () => {
    server.use(http.post('*/api/invitations/40/revocation', () => new HttpResponse(null, { status: 500 })))
    invitationPage()
    const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Revoke link' })
    await pressWithFocusOnBody(button)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(button)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(button))
  })

  it('leaves the focus on a control the organizer moved to while "Revoke link" ran', async () => {
    const answers: ((response: Response) => void)[] = []
    server.use(http.post('*/api/invitations/40/revocation', () => new Promise<Response>((resolve) => answers.push(resolve))))
    invitationPage({ row: { ...sophie, status: 'declined' } })
    const revoke = await screen.findByRole<HTMLButtonElement>('button', { name: 'Revoke link' })
    await pressWithFocusOnBody(revoke)
    await waitFor(() => expect(answers).toHaveLength(1))
    const save = screen.getByRole('button', { name: 'Save response' })
    act(() => save.focus())
    answers[0]!(new HttpResponse(null, { status: 500 }))
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(revoke)).toBe(false))
    expect(document.activeElement).toBe(save)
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
  const waiting: OverviewRow = { ...sophie, linkActive: false, notified: false, remindable: false, notifiable: true, mail: null }

  it('says so in place of the state of the link and offers no revocation', async () => {
    const { container } = invitationPage()
    serveRow(() => waiting)
    const heading = await screen.findByRole('heading', { level: 2, name: 'Personal link' })
    const section = heading.closest('section')!
    await waitFor(() => expect(within(section).getByText('not notified yet')).toBeTruthy())
    expect(within(section).getByRole('button', { name: 'Send invitation' })).toBeTruthy()
    expect(within(section).queryByRole('button', { name: 'Revoke link' })).toBeNull()
    expect(within(section).queryByText(/link revoked/)).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('makes the member notified with "Send invitation"', async () => {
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
    await confirmQuestion('Send invitation')
    expect(await within(section).findByText('link works, mail waits')).toBeTruthy()
    expect(await within(section).findByRole('button', { name: 'Revoke link' })).toBeTruthy()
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

const takeOff = 'Take off this gathering: Clara Grün'

describe('section "This gathering"', () => {
  const clara: OverviewRow = { ...sophie, invitationId: 41, firstName: 'Clara', lastName: 'Grün', status: 'accepted', notified: true, remindable: false, mail: 'sent' }
  const inProject: Gathering = {
    id: 5,
    title: 'Probe',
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
    projectIds: [7],
    projects: [{ id: 7, name: 'Weihnachtsoratorium' }],
  }
  const inLineUp: GatheringLineUpMember = { invitationId: 41, memberId: 2, firstName: 'Clara', lastName: 'Grün', sectionId: null, active: true, status: 'accepted', notified: true, takenOut: false }
  const totals = { accepted: 1, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }

  /** Serves the page of Clara's invitation at Probe and the overview it opens, and records each change of the line-up at the gathering. */
  function serve({ gathering = inProject, row = clara, lineUp = [inLineUp] }: { gathering?: Gathering; row?: OverviewRow; lineUp?: GatheringLineUpMember[] } = {}) {
    const changes: unknown[] = []
    let taken = false
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
      getGetGatheringMockHandler(gathering),
      getListInvitationsMockHandler([]),
      getListSectionsMockHandler([]),
      getReadSettingsMockHandler(settingsWith('Asia/Kathmandu')),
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

  it.each([
    ['the heading of the section', 'H2 This gathering', [inLineUp]],
    ['the title when the member is not at the gathering', 'H1 Invitation of Clara Grün', []],
  ])('keeps its failure while only the line-up loads again and then gives the focus to %s', async (_, focused, lineUp) => {
    serve()
    server.use(http.get('*/api/gatherings/5/line-up', () => HttpResponse.error()))
    const heading = await screen.findByRole('heading', { level: 2, name: 'This gathering' })
    const section = within(heading.closest('section')!)
    const retry = section.getByRole<HTMLButtonElement>('button', { name: 'Try again' })
    expect(screen.getByRole('radio', { name: 'Yes' })).toBeTruthy()
    const again = heldRequest('*/api/gatherings/5/line-up')
    server.use(again.handler)
    const requests = recordRequests(server)
    await userEvent.click(retry)
    await again.asked()
    await act(resultRendered)
    expect(retry.isConnected && isLocked(retry)).toBe(true)
    expect(requests.filter((request) => request.includes('/api/gatherings'))).toEqual(['GET /api/gatherings/5/line-up'])
    again.answer(HttpResponse.json(lineUp))
    await waitFor(() => expect(focusedHeading()).toBe(focused))
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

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

  it('names a member taken back as not notified without the state of an earlier mail', async () => {
    serve({ row: { ...clara, status: 'pending', notified: false, linkActive: false, mail: 'sent' } })
    const section = (await screen.findByRole('heading', { level: 2, name: 'Personal link' })).closest('section')!
    expect(within(section).getByText('not notified yet').textContent).toBe('not notified yet')
  })

  it('asks with the sentence of the section and sends nothing before the confirmation', async () => {
    const { changes } = serve()
    const question = await openQuestion(takeOff)
    expect(
      screen.getByRole('alertdialog', {
        name: 'Take Clara Grün off this gathering?',
        description: 'The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up.',
      }),
    ).toBe(question)
    expect(within(question).getAllByRole('button').map(labelOf)).toEqual(['Back', 'Take off this gathering'])
    await closeQuestion()
    expect(changes).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: takeOff })))
    expect(deutsch('taken-out-take-off-title', { name: 'Clara Grün' })).toBe('Clara Grün von diesem Treffen nehmen?')
  })

  it('keeps the question open when the member leaves the line-up behind it and closes the section with "Back"', async () => {
    const { queryClient } = serve()
    await openQuestion(takeOff)
    server.use(http.get('*/api/gatherings/5/line-up', () => HttpResponse.json([])))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5/line-up'] }))
    expect(screen.getByRole('alertdialog', { name: 'Take Clara Grün off this gathering?' })).toBeTruthy()
    await closeQuestion()
    expect(screen.queryByRole('heading', { level: 2, name: 'This gathering' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Invitation of Clara Grün' })))
  })

  it('takes off after the confirmation and opens the overview with the notice in focus', async () => {
    const { changes, router } = serve()
    await confirmQuestion(takeOff, 'Take off this gathering')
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
    await confirmQuestion(takeOff, 'Take off this gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await screen.findByRole('heading', { level: 2, name: /at this gathering/i })
    expect(screen.queryByText(/was taken off this gathering/)).toBeNull()
  })

  it.each([
    ['ended', () => refusal('gathering', 'ended'), 'This gathering has ended and can no longer change.'],
    ['cancelled', () => refusal('gathering', 'cancelled'), 'This gathering was cancelled in the meantime.'],
    ['deleted', gone, 'This gathering no longer exists.'],
  ])('names that the gathering is %s in the question with the focus on "Back"', async (_, answer, text) => {
    serve()
    server.use(http.post('*/api/gatherings/5/line-up', answer))
    const question = await confirmQuestion(takeOff, 'Take off this gathering')
    expect(await within(question).findByText(text)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Back' })))
  })

  it('names a failed take off in the question and keeps the member', async () => {
    const { router } = serve()
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    await expectFailureInQuestion(takeOff, 'Take off this gathering')
    expect(router.state.location.pathname).toBe('/gatherings/5/invitations/41')
  })
})

describe('refusals on the page of an invitation', () => {
  it.each([
    ['a cancelled gathering', () => refusal('gathering', 'cancelled'), 'This gathering was cancelled in the meantime.'],
    ['a member taken out', gone, 'This member no longer stands at this gathering.'],
  ])('names %s in the question after "Send invitation"', async (_, answer, text) => {
    server.use(http.post('*/api/invitations/40/resend', answer))
    invitationPage()
    const question = await confirmQuestion('Send invitation')
    expect((await within(question).findByText(text)).closest('[role="alert"]')).toBeTruthy()
  })

  it('names a member taken out after a save on their behalf', async () => {
    server.use(http.put('*/api/invitations/40/response', gone))
    invitationPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('This member no longer stands at this gathering.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'No' }).getAttribute('aria-checked')).toBe('true')
  })

  it('states a revoked link in the language chosen afterwards', async () => {
    server.use(http.post('*/api/invitations/40/revocation', () => new HttpResponse(null, { status: 204 })))
    const { switchTo } = invitationPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Revoke link' }))
    await screen.findByText('Link of Sophie revoked.')
    switchTo('de')
    expect(screen.getByText(deutsch('invitation-revoked', { name: 'Sophie' }))).toBeTruthy()
  })
})

describe('ended session on the page of an invitation', () => {
  it('opens the sign-in page after a refused save on behalf of the member', async () => {
    const { router } = invitationPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    server.use(
      http.put('*/api/invitations/40/response', () => new HttpResponse(null, { status: 401 })),
      http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    )
    const alerts = recordAlerts()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Your last change is not saved.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/sign-in')
    expect([...alerts]).toEqual([])
  })

  it('leaves the focus on the mail address of the sign-in page after a refused "Send invitation"', async () => {
    invitationPage()
    await screen.findByRole('button', { name: 'Send invitation' })
    server.use(
      http.post('*/api/invitations/40/resend', () => new HttpResponse(null, { status: 401 })),
      http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    )
    await confirmQuestion('Send invitation')
    const mail = await screen.findByRole('textbox', { name: 'Mail address' })
    await waitFor(() => expect(document.activeElement).toBe(mail))
    await resultRendered()
    expect(document.activeElement).toBe(mail)
  })
})

describe('sign of a running request', () => {
  showSignsAtOnce()

  it('shows on "Revoke link" alone while "Send invitation" is disabled', async () => {
    const request = heldRequest('*/api/invitations/40/revocation', 'post')
    server.use(request.handler)
    invitationPage()
    const button = await screen.findByRole('button', { name: 'Revoke link' })
    await userEvent.click(button)
    await waitFor(() => expect(spinningControls()).toEqual([button]))
    expect(screen.getByRole('button', { name: 'Send invitation' }).matches(':disabled')).toBe(true)
    expect(document.activeElement).toBe(button)
    await request.asked()
    request.answer(new HttpResponse(null, { status: 204 }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
  })
})
