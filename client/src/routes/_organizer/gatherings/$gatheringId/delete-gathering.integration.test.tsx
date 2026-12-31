// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getGetProjectMockHandler,
  getListAskedMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectGatheringsMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { gone } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, openQuestion, renderApp } from '@/testing/app'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const weekend: Gathering = {
  id: 5,
  title: 'Probenwochenende',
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

function row(invitationId: number, status: OverviewRow['status'], notified = true): OverviewRow {
  return {
    invitationId,
    firstName: `Member${invitationId}`,
    lastName: 'Tester',
    status,
    changedBy: status === 'pending' ? null : 'member',
    changedAt: status === 'pending' ? null : '2027-02-20T08:30:00Z',
    outsideSpan: false,
    linkActive: true,
    notified,
    active: true,
    remindable: status === 'pending' && notified,
    notifiable: !notified,
    mail: 'sent',
  }
}

const emptyTotals = { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }

/** Serves the overview of the gathering with the given rows and records each request to delete it. Unless given, the number of cancellation mails is that of the notified rows. */
function organizerPage(
  gathering: Parameters<typeof getGetGatheringMockHandler>[0] = weekend,
  rows: OverviewRow[] = [row(1, 'pending')],
  at: string | ReturnType<typeof createMemoryHistory> = '/gatherings/5',
  cancellationMails = rows.filter((known) => known.notified).length,
) {
  const deletions: string[] = []
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringMockHandler(gathering),
    getListMembersMockHandler([]),
    getListInvitationsMockHandler([]),
    getListLineUpAtMockHandler([]),
    getListSectionsMockHandler([]),
    getOverviewMockHandler({ rows, totals: emptyTotals, sections: [], cancellationMails, leftToInvite: 0 }),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    http.delete('*/api/gatherings/:id', ({ params }) => {
      deletions.push(String(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return { deletions, ...renderApp(at) }
}

function section(): HTMLElement {
  return screen.getByRole('heading', { level: 2, name: 'Delete gathering', hidden: true }).closest('section')!
}

const twelve = Array.from({ length: 12 }, (_, index) => row(index + 1, 'pending'))
const twelveMails = '12 members get the cancellation mail. All responses are lost.'

describe('section to delete a gathering', () => {
  it('shows in an open, a cancelled and an ended gathering, below the invitations', async () => {
    for (const gathering of [weekend, { ...weekend, cancelled: true }, { ...weekend, begun: true, ended: true }]) {
      const { unmount } = organizerPage(gathering)
      const button = await screen.findByRole('button', { name: 'Delete gathering' })
      expect(button.getAttribute('data-variant')).toBe('outline')
      const invitations = document.getElementById('invitations-heading')!.closest('section')!
      expect(invitations.compareDocumentPosition(section()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'Edit gathering' }) === null).toBe(gathering !== weekend)
      unmount()
    }
    expect(deutsch('gathering-delete')).toBe('Treffen löschen')
  })

  it('asks with the sentence of the section and sends nothing before the confirmation', async () => {
    const { deletions } = organizerPage(weekend, twelve)
    await openQuestion('Delete gathering')
    expect(screen.getByRole('alertdialog', { name: 'Delete Probenwochenende?', description: twelveMails })).toBeTruthy()
    await closeQuestion()
    expect(deletions).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete gathering' })))
    expect(deutsch('gathering-delete-title', { title: 'Probenwochenende' })).toBe('Probenwochenende löschen?')
  })

  it('asks without a description when nothing follows', async () => {
    organizerPage(weekend, [row(1, 'pending', false)])
    const question = await openQuestion('Delete gathering')
    expect(question.getAttribute('aria-describedby')).toBeNull()
    expect(question.querySelector('p')).toBeNull()
  })

  it('deletes after the confirmation and reports it on the gathering list with the focus', async () => {
    const { deletions, router } = organizerPage()
    await confirmQuestion('Delete gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(deletions).toEqual(['5'])
    const alert = await screen.findByText('Probenwochenende was deleted.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/gatherings')
  })

  it('opens the gathering list also for a gathering opened from a project', async () => {
    const history = createMemoryHistory({ initialEntries: ['/projects/7', '/gatherings/5'], initialIndex: 1 })
    const { router } = organizerPage(weekend, [row(1, 'pending')], history)
    await confirmQuestion('Delete gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(await screen.findByText('Probenwochenende was deleted.')).toBeTruthy()
  })

  it('closes the question when the organizer moves to another gathering', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings/6'] })
    const { deletions, router } = organizerPage(({ params }) => ({ ...weekend, id: Number(params.id) }), [row(1, 'pending')], history)
    await screen.findByRole('button', { name: 'Delete gathering' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await openQuestion('Delete gathering')
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/6'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(deletions).toEqual([])
  })

  it('stays on the overview with the question open when the deletion fails', async () => {
    const { router } = organizerPage()
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 500 })))
    await expectFailureInQuestion('Delete gathering')
    expect(router.state.location.pathname).toBe('/gatherings/5')
  })

  it('opens the gathering list when the gathering is gone already', async () => {
    const { router, queryClient } = organizerPage()
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 404 })))
    await confirmQuestion('Delete gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(queryClient.getQueryData(['/api/gatherings/5'])).toBeUndefined()
    expect(queryClient.getQueryData(['/api/gatherings/5/overview'])).toBeUndefined()
  })
})

describe('page of a gathering that somebody else deletes', () => {
  it('becomes the page for a missing record once it loads again', async () => {
    const { router, queryClient } = organizerPage()
    await screen.findByRole('heading', { level: 1, name: 'Probenwochenende' })
    server.use(http.get('*/api/gatherings/5', gone), http.get('*/api/gatherings/5/*', gone))
    await act(() => queryClient.invalidateQueries({ queryKey: ['/api/gatherings/5'] }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'This page does not exist' })
    expect(screen.getByText('Perhaps the gathering was deleted.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(router.state.location.pathname).toBe('/gatherings/5')
  })
})

describe('sentence of consequence of a deletion', () => {
  it('names the mails and the lost responses of an open gathering', async () => {
    const { unmount } = organizerPage(weekend, [...twelve, row(13, 'accepted', false)])
    expect(await screen.findByText(twelveMails)).toBeTruthy()
    unmount()
    organizerPage(weekend, [row(1, 'pending'), row(2, 'pending', false)])
    expect(await screen.findByText('One member gets the cancellation mail. All responses are lost.')).toBeTruthy()
    expect(deutsch('gathering-delete-mails', { count: 12 })).toBe('12 Mitglieder bekommen die Mail zur Absage.')
    expect(deutsch('gathering-delete-mails', { count: 1 })).toBe('Ein Mitglied bekommt die Mail zur Absage.')
    expect(deutsch('gathering-delete-responses')).toBe('Alle Rückmeldungen gehen verloren.')
  })

  it('counts the asked members the overview names', async () => {
    const ten = Array.from({ length: 10 }, (_, index) => row(index + 1, 'pending'))
    const { unmount } = organizerPage(weekend, ten, '/gatherings/5', 12)
    expect(await screen.findByText(twelveMails)).toBeTruthy()
    unmount()
    organizerPage(weekend, ten, '/gatherings/5', 0)
    await screen.findByRole('button', { name: 'Delete gathering' })
    expect(section().querySelector('p')).toBeNull()
  })

  it('names only the lost responses of a cancelled or ended gathering', async () => {
    for (const gathering of [{ ...weekend, cancelled: true }, { ...weekend, begun: true, ended: true }]) {
      const { unmount } = organizerPage(gathering, [row(1, 'declined'), row(2, 'pending')])
      await screen.findByRole('button', { name: 'Delete gathering' })
      expect(section().querySelector('p')?.textContent).toBe('All responses are lost.')
      unmount()
    }
  })

  it('says nothing when no mail goes and nobody answered', async () => {
    for (const [gathering, rows] of [
      [weekend, [row(1, 'pending', false)]],
      [{ ...weekend, cancelled: true }, [row(1, 'pending')]],
    ] as const) {
      const { unmount } = organizerPage(gathering, [...rows])
      await screen.findByRole('button', { name: 'Delete gathering' })
      expect(section().querySelector('p')).toBeNull()
      unmount()
    }
  })
})

describe('question while the data behind it changes', () => {
  it('keeps the sentence it opened with when the overview loads again with fewer members', async () => {
    const { queryClient } = organizerPage(weekend, twelve)
    const question = await openQuestion('Delete gathering')
    server.use(getOverviewMockHandler({ rows: twelve.slice(1), totals: emptyTotals, sections: [], cancellationMails: 11, leftToInvite: 0 }))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    await waitFor(() => expect(section().querySelector('p')!.textContent).toBe('11 members get the cancellation mail. All responses are lost.'))
    expect(within(question).getByText(twelveMails)).toBeTruthy()
  })

  it('stays open and deletes when a new load of the page gets no answer', async () => {
    const { deletions, queryClient } = organizerPage(weekend, twelve)
    const question = await openQuestion('Delete gathering')
    server.use(
      http.get('*/api/gatherings/5', () => HttpResponse.error()),
      http.get('*/api/gatherings/5/overview', () => HttpResponse.error()),
    )
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5'] }))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    expect(screen.getByRole('alertdialog', { name: 'Delete Probenwochenende?', description: twelveMails })).toBe(question)
    within(question).getByRole('button', { name: 'Delete gathering' }).click()
    await waitFor(() => expect(deletions).toEqual(['5']))
  })

  it('stays open while the rows of the overview are gone', async () => {
    const { queryClient } = organizerPage(weekend, twelve)
    await openQuestion('Delete gathering')
    server.use(http.get('*/api/gatherings/5/overview', () => new Promise(() => {})))
    act(() => void queryClient.resetQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    await waitFor(() => expect(screen.queryByRole('searchbox', { name: 'Search name', hidden: true })).toBeNull())
    expect(screen.getByRole('alertdialog', { name: 'Delete Probenwochenende?', description: twelveMails })).toBeTruthy()
  })
})

describe('history after deleting a gathering', () => {
  it('leads back to the page before the overview without requesting the deleted gathering', async () => {
    const history = createMemoryHistory({ initialEntries: ['/projects/7', '/gatherings/5'], initialIndex: 1 })
    const { router } = organizerPage(weekend, [row(1, 'pending')], history)
    server.use(
      getGetProjectMockHandler({ id: 7, name: 'Weihnachtsoratorium', gatheringCount: 1, past: false }),
      getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
      getListLineUpMockHandler([]),
      getListAskedMockHandler([]),
      getListShortlistMockHandler([]),
    )
    const requested: string[] = []
    await confirmQuestion('Delete gathering')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    server.use(
      http.get('*/api/gatherings/5', () => {
        requested.push('/api/gatherings/5')
        return new HttpResponse(null, { status: 404 })
      }),
    )
    act(() => router.history.back())
    expect(await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7')
    expect(requested).toEqual([])
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })
})

