// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const weekend: Gathering = {
  id: 5,
  title: 'Probenwochenende',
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
  invited: true,
  invitationCount: 1,
}

function row(invitationId: number, status: OverviewRow['status'], notified = true): OverviewRow {
  return {
    invitationId,
    firstName: `Member${invitationId}`,
    lastName: 'Tester',
    status,
    changedBy: status === 'pending' ? null : 'member',
    changedAt: status === 'pending' ? null : '2027-02-20T09:30',
    outsideSpan: false,
    linkActive: true,
    notified,
    active: true,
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
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }),
    getGetGatheringMockHandler(gathering),
    getListMembersMockHandler([]),
    getListInvitationsMockHandler([]),
    getListLineUpAtMockHandler([]),
    getListSectionsMockHandler([]),
    getOverviewMockHandler({ rows, totals: emptyTotals, sections: [], cancellationMails }),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    http.delete('*/api/gatherings/:id', ({ params }) => {
      deletions.push(String(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return { deletions, ...renderApp(at) }
}

/** Presses the button of the deletion with fake timers that the test advances. */
async function pressDelete() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Delete gathering' }))
  return user
}

function warning(): string {
  return screen.getAllByRole('status').find((region) => region.querySelector('[data-variant="warning"]'))!.textContent
}

function section(): HTMLElement {
  return screen.getByRole('heading', { level: 2, name: 'Delete gathering' }).closest('section')!
}

function controls(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('button, input, select')].filter((control) => !section().contains(control) && control.closest('main'))
}

function lockedStates(): boolean[] {
  const named = ['Cancel gathering', 'Notify one member', 'Remind one member', 'Resend mail to Member3 Tester', 'Take back Ben Adler', 'More filters'].map((name) =>
    screen.getByRole('button', { name }),
  )
  const fields = [
    screen.getByRole('radio', { name: 'All 3' }),
    screen.getByRole('searchbox', { name: 'Search name' }),
    screen.getByRole('combobox', { name: 'Sort by' }),
    screen.getByRole('combobox', { name: 'Group by' }),
  ]
  return [...named, ...fields, ...controls()].map((control) => control.matches(':disabled'))
}

const twelve = Array.from({ length: 12 }, (_, index) => row(index + 1, 'pending'))
const twelveMails = '12 members get the cancellation mail. All responses are lost.'

afterEach(() => {
  vi.useRealTimers()
})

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

  it('deletes after ten seconds without a dialog and confirms it on the gathering list with the focus', async () => {
    const { deletions, router } = organizerPage()
    await pressDelete()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(deletions).toEqual(['5'])
    const alert = await screen.findByText('Probenwochenende was deleted.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/gatherings')
  })

  it('opens the gathering list also for a gathering opened from a project', async () => {
    const history = createMemoryHistory({ initialEntries: ['/projects/7', '/gatherings/5'], initialIndex: 1 })
    const { router } = organizerPage(weekend, [row(1, 'pending')], history)
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(await screen.findByText('Probenwochenende was deleted.')).toBeTruthy()
  })

  it('withdraws when the organizer moves to another gathering', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings/6'] })
    const { deletions, router } = organizerPage(({ params }) => ({ ...weekend, id: Number(params.id) }), [row(1, 'pending')], history)
    await screen.findByRole('button', { name: 'Delete gathering' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await pressDelete()
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/6'))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(deletions).toEqual([])
  })

  it('withdraws', async () => {
    const { deletions } = organizerPage()
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(deletions).toEqual([])
    expect(screen.getByText('Probenwochenende stays.')).toBeTruthy()
  })

  it('stays on the overview with an error when the deletion fails', async () => {
    const { router } = organizerPage()
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 500 })))
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    const alert = await screen.findByText('Something went wrong. Try again.')
    expect(alert.closest('section')).toBe(section())
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/gatherings/5')
  })

  it('opens the gathering list when the gathering is gone already', async () => {
    const { router, queryClient } = organizerPage()
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 404 })))
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(queryClient.getQueryData(['/api/gatherings/5'])).toBeUndefined()
    expect(queryClient.getQueryData(['/api/gatherings/5/overview'])).toBeUndefined()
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

describe('warning while a gathering is deleted', () => {
  it('names the mails while the time runs and while it stands', async () => {
    organizerPage(weekend, twelve)
    const user = await pressDelete()
    expect(warning()).toBe(`Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards. ${twelveMails}`)
    expect(screen.getByText(twelveMails).className).toContain('max-w-reading')
    expect(screen.getByText(/^Probenwochenende will be deleted shortly/).className).toContain('max-w-reading')
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    expect(warning()).toBe(`Probenwochenende is not deleted while the time stands still. Press the button again to withdraw it. The list of gatherings opens afterwards. ${twelveMails}`)
    expect(deutsch('gathering-delete-pending', { title: 'Probenwochenende' })).toBe(
      'Probenwochenende wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.',
    )
    expect(deutsch('gathering-delete-paused', { title: 'Probenwochenende' })).toBe(
      'Probenwochenende wird nicht gelöscht, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.',
    )
  })

  it('warns plainly when nothing follows', async () => {
    organizerPage(weekend, [row(1, 'pending', false)])
    await pressDelete()
    expect(warning()).toBe('Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.')
  })
})

describe('overview while a gathering is deleted', () => {
  const inProject: Gathering = { ...weekend, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }
  const busyRows = [row(1, 'pending'), row(2, 'pending', false), { ...row(3, 'accepted'), mail: 'failed' as const }]

  function busyPage() {
    const page = organizerPage(inProject, busyRows)
    server.use(
      getListLineUpAtMockHandler([
        { invitationId: 42, memberId: 42, firstName: 'Ben', lastName: 'Adler', sectionId: null, active: true, status: 'pending', notified: false, takenOut: true },
      ]),
    )
    return page
  }

  it('disables every control outside the section while the time runs and while it stands', async () => {
    busyPage()
    await screen.findByRole('button', { name: 'Take back Ben Adler' })
    await screen.findByRole('button', { name: 'Resend mail to Member3 Tester' })
    expect(lockedStates().every((disabled) => !disabled)).toBe(true)
    const user = await pressDelete()
    expect(lockedStates().every(Boolean)).toBe(true)
    expect(screen.getByRole('link', { name: 'Member1 Tester' }).matches(':disabled')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    expect(lockedStates().every(Boolean)).toBe(true)
  })

  it('disables the open question of the cancellation, so only the deletion goes out', async () => {
    const { deletions } = organizerPage()
    const cancellations: string[] = []
    server.use(
      http.post('*/api/gatherings/:id/cancellation', ({ params }) => {
        cancellations.push(String(params.id))
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    await user.click(screen.getByRole('button', { name: 'Cancel gathering' }))
    await user.click(screen.getByRole('button', { name: 'Delete gathering' }))
    const confirm = screen.getByRole('button', { name: 'Cancel gathering' })
    expect(confirm.matches(':disabled')).toBe(true)
    await user.click(confirm)
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(deletions).toEqual(['5']))
    expect(cancellations).toEqual([])
  })

  it('ends the lock with a withdrawal', async () => {
    busyPage()
    await screen.findByRole('button', { name: 'Take back Ben Adler' })
    await screen.findByRole('button', { name: 'Resend mail to Member3 Tester' })
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    expect(lockedStates().every((disabled) => !disabled)).toBe(true)
  })

  it('ends the lock when the deletion fails', async () => {
    busyPage()
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 500 })))
    await screen.findByRole('button', { name: 'Take back Ben Adler' })
    await screen.findByRole('button', { name: 'Resend mail to Member3 Tester' })
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    expect(lockedStates().every((disabled) => !disabled)).toBe(true)
  })

  it('does not lock another gathering, nor the first one again', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings/6'] })
    const { deletions, router } = organizerPage(({ params }) => ({ ...weekend, id: Number(params.id) }), [row(1, 'pending')], history)
    await screen.findByRole('button', { name: 'Delete gathering' })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    await pressDelete()
    expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(true)
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/6'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(false))
    expect(controls().some((control) => control.matches(':disabled'))).toBe(false)
    act(() => router.history.forward())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(false))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(deletions).toEqual([])
  })

  it('keeps the lock of a new period when the deletion of an earlier visit fails', async () => {
    const history = createMemoryHistory({ initialEntries: ['/gatherings/6', '/gatherings/5'], initialIndex: 1 })
    const { router } = organizerPage(({ params }) => ({ ...weekend, id: Number(params.id) }), [row(1, 'pending')], history)
    let failFirst: (() => void) | undefined
    server.use(
      http.delete('*/api/gatherings/:id', () => new Promise<Response>((resolve) => (failFirst = () => resolve(new HttpResponse(null, { status: 500 })))), { once: true }),
    )
    const user = await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(failFirst).toBeDefined())
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/6'))
    act(() => router.history.forward())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(false))
    await user.click(screen.getByRole('button', { name: 'Delete gathering' }))
    expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(true)
    await act(async () => failFirst!())
    await act(() => vi.advanceTimersByTimeAsync(100))
    expect(screen.getByRole('button', { name: 'Cancel gathering' }).matches(':disabled')).toBe(true)
  })
})

describe('section while the rows of the overview go', () => {
  it('keeps the warning with the last sentence it knew, withdraws without a request and starts again', async () => {
    const { deletions, queryClient } = organizerPage(weekend, twelve)
    const user = await pressDelete()
    server.use(http.get('*/api/gatherings/5/overview', () => new Promise(() => {})))
    act(() => void queryClient.resetQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    await waitFor(() => expect(screen.queryByRole('searchbox', { name: 'Search name' })).toBeNull())
    expect(warning()).toBe(`Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards. ${twelveMails}`)
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(deletions).toEqual([])
    expect(screen.getByText('Probenwochenende stays.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Delete gathering' }))
    expect(warning()).toBe(`Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards. ${twelveMails}`)
  })

  it('follows the rows that return during the period, as after a cancellation', async () => {
    const { queryClient } = organizerPage(weekend, twelve)
    await pressDelete()
    expect(warning()).toContain(twelveMails)
    server.use(getGetGatheringMockHandler({ ...weekend, cancelled: true }))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5'] }))
    await waitFor(() => expect(warning()).toBe('Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.'))
  })

  it('shows the error when the deletion fails without the rows', async () => {
    const { queryClient } = organizerPage(weekend, twelve)
    server.use(http.delete('*/api/gatherings/:id', () => new HttpResponse(null, { status: 500 })))
    await pressDelete()
    server.use(http.get('*/api/gatherings/5/overview', () => new Promise(() => {})))
    act(() => void queryClient.resetQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    await waitFor(() => expect(screen.queryByRole('searchbox', { name: 'Search name' })).toBeNull())
    await act(() => vi.advanceTimersByTimeAsync(10000))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
  })

  it('withdraws when the gathering itself answers 401', async () => {
    const { deletions, queryClient } = organizerPage()
    await pressDelete()
    server.use(http.get('*/api/gatherings/5', () => new HttpResponse(null, { status: 401 })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/gatherings/5'] }))
    await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: 'Delete gathering' })).toBeNull())
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(deletions).toEqual([])
  })
})

describe('history after deleting a gathering', () => {
  it('leads back to the page before the overview without requesting the deleted gathering', async () => {
    const history = createMemoryHistory({ initialEntries: ['/projects/7', '/gatherings/5'], initialIndex: 1 })
    const { router } = organizerPage(weekend, [row(1, 'pending')], history)
    server.use(
      getGetProjectMockHandler({ id: 7, name: 'Weihnachtsoratorium', gatheringCount: 1, past: false, activeLineUpCount: 0 }),
      getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
      getListLineUpMockHandler([]),
      getListAskedMockHandler([]),
    )
    const requested: string[] = []
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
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
    expect(screen.queryByText('Something went wrong. Try again.')).toBeNull()
  })
})

describe('long title in the texts of deleting a gathering', () => {
  it('wraps a title of 100 characters in the warning and the withdrawn message', async () => {
    const title = 'T'.repeat(100)
    organizerPage({ ...weekend, title })
    const user = await pressDelete()
    const alert = screen.getByText(new RegExp(`^${title} will be deleted shortly`)).closest('[data-slot="alert"]')!
    expect(alert.className).toContain('wrap-anywhere')
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    expect(screen.getByText(`${title} stays.`).className).toContain('wrap-anywhere')
  })
})
