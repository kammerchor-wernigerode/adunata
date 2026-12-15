// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetLineUpEntryMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListLineUpMockHandler,
  getListProjectGatheringsMockHandler,
  getListSectionsMockHandler,
} from '@/api/generated/api.msw'
import type { LineUpEntry, Member, MemberGathering, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, silenceProvokedErrors, violations, withdrawWarning } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true, sectionId: null }
const oratorio: Project = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2027-03-12', lastDay: '2027-04-02', gatheringCount: 3, activeLineUpCount: 0, past: false }

function gathering(id: number, title: string, changes: Partial<MemberGathering> = {}): MemberGathering {
  return {
    id,
    title,
    firstDay: '2027-03-12',
    lastDay: '2027-03-14',
    cancelled: false,
    ended: false,
    invitationId: 100 + id,
    status: 'pending',
    notified: true,
    takenOut: false,
    keptBy: [],
    ...changes,
  }
}

const clara: LineUpEntry = {
  memberId: 2,
  firstName: 'Clara',
  lastName: 'Grün',
  active: true,
  asked: false,
  link: null,
  declines: [],
  gatherings: [
    gathering(5, 'Stimmprobe', { takenOut: true }),
    gathering(6, 'Probe', { status: 'accepted' }),
    gathering(8, 'Konzert', { firstDay: '2027-04-02', lastDay: '2027-04-02', notified: false }),
  ],
}

/** Serves the page of Clara in Weihnachtsoratorium and the page of the project it opens afterwards, and records each change of the line-up. */
function serve(entry: LineUpEntry = clara) {
  const changes: unknown[] = []
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetProjectMockHandler(oratorio),
    getGetLineUpEntryMockHandler(entry),
    getListLineUpMockHandler([]),
    getListSectionsMockHandler([]),
    getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
    http.post('*/api/projects/7/line-up', async ({ request }) => {
      changes.push(await request.json())
      return HttpResponse.json({ count: 0 }, { status: 201 })
    }),
  )
  return changes
}

function consequence() {
  return within(screen.getByRole('heading', { level: 2, name: 'Line-up' }).closest('section')!).getAllByText(/then stands at no/)[0]!
}

async function pressRemove() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Remove from the line-up' }))
  return user
}

describe('page of one member in a project', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('names the member and the project and lists the sections in order', async () => {
    serve()
    const { container } = renderApp('/projects/7/members/2')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })
    await waitFor(() => expect(document.title.startsWith('Clara Grün in Weihnachtsoratorium')).toBe(true))
    expect(heading.nextElementSibling!.textContent).toBe('in the line-up')
    expect(screen.getAllByRole('heading', { level: 2 }).map((section) => section.textContent)).toEqual(['Gatherings', 'Line-up'])
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-member-title', { name: 'Clara Grün', project: 'Weihnachtsoratorium' })).toBe('Clara Grün in Weihnachtsoratorium')
    expect(deutsch('line-up-member-section')).toBe('Mitwirkung')
  })

  it('shares the listing width with the header', async () => {
    serve()
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })
    expect(screen.getByRole('main').className).toContain('max-w-listing')
    expect(screen.getByRole('banner').firstElementChild!.className).toContain('max-w-listing')
    const block = screen.getByRole('region', { name: 'Line-up' })
    expect(block.querySelector('p')!.className).toContain('max-w-reading')
    expect(block.querySelector(':scope > [role="status"]:not(.sr-only)')!.className).toContain('max-w-reading')
  })

  it('names an inactive member', async () => {
    serve({ ...clara, active: false })
    renderApp('/projects/7/members/2')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })
    expect(heading.nextElementSibling!.textContent).toBe('in the line-up, inactive')
    expect(deutsch('line-up-member-inactive')).toBe('wirkt mit, inaktiv')
  })

  it('lists the gatherings with their response and a taken out one without a link', async () => {
    serve()
    renderApp('/projects/7/members/2')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Gatherings' })).closest('section')!
    const rows = within(section).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual([
      'StimmprobeFri, March 12\u2009–\u2009Sun, March 14, 2027taken out',
      'ProbeFri, March 12\u2009–\u2009Sun, March 14, 2027Accepted',
      'KonzertFri, April 2, 2027Pendingnot notified yet',
    ])
    expect(within(rows[0]!).queryByRole('link')).toBeNull()
    expect(within(rows[1]!).getByRole('link', { name: 'Probe' }).getAttribute('href')).toBe('/gatherings/6/invitations/106')
    expect(within(rows[2]!).getByRole('link', { name: 'Konzert' }).getAttribute('href')).toBe('/gatherings/8/invitations/108')
    expect(deutsch('taken-out-state')).toBe('herausgenommen')
  })

  it('names a cancelled gathering and no missing notice at an ended one', async () => {
    serve({
      ...clara,
      gatherings: [gathering(5, 'Abgesagt', { cancelled: true, notified: false }), gathering(6, 'Herbstcamp', { ended: true, notified: false, status: 'accepted' })],
    })
    renderApp('/projects/7/members/2')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Gatherings' })).closest('section')!
    const rows = within(section).getAllByRole('listitem')
    expect(rows[0]!.textContent).toMatch(/Cancelled$/)
    expect(rows[1]!.textContent).toMatch(/Accepted$/)
    expect(section.textContent).not.toContain('not notified yet')
  })

  it('says that a project without gatherings has none', async () => {
    serve({ ...clara, gatherings: [] })
    renderApp('/projects/7/members/2')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Gatherings' })).closest('section')!
    expect(within(section).getByText('No gatherings yet')).toBeTruthy()
  })

  it('counts three acceptances that lapse', async () => {
    serve({
      ...clara,
      gatherings: [
        gathering(5, 'Stimmprobe', { status: 'accepted' }),
        gathering(6, 'Probe', { status: 'tentative' }),
        gathering(8, 'Konzert', { status: 'accepted' }),
        gathering(9, 'Herbstcamp', { status: 'accepted', ended: true }),
        gathering(10, 'Abgesagt', { status: 'declined' }),
        gathering(11, 'Ausgefallen', { status: 'accepted', cancelled: true }),
      ],
    })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    expect(consequence().textContent).toBe('Clara Grün then stands at no upcoming gathering of the project. 3 acceptances lapse.')
    expect(screen.getByRole('button', { name: 'Remove from the line-up' }).getAttribute('data-variant')).toBe('outline')
    expect(deutsch('line-up-member-consequence', { name: 'Clara Grün' })).toBe('Clara Grün steht danach an keinem kommenden Treffen des Projekts.')
    expect(deutsch('line-up-member-lapse', { count: 3 })).toBe('3 Zusagen verfallen.')
    expect(deutsch('line-up-member-remove')).toBe('Aus den Mitwirkenden nehmen')
  })

  it('names one acceptance that lapses', async () => {
    serve()
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    expect(consequence().textContent).toBe('Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses.')
    expect(deutsch('line-up-member-lapse', { count: 1 })).toBe('Eine Zusage verfällt.')
  })

  it('leaves out the acceptances without one that lapses', async () => {
    serve({ ...clara, gatherings: [gathering(9, 'Herbstcamp', { status: 'accepted', ended: true })] })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    expect(consequence().textContent).toBe('Clara Grün then stands at no upcoming gathering of the project.')
  })

  it('names a gathering that a second line-up keeps', async () => {
    serve({ ...clara, gatherings: [gathering(6, 'Generalprobe', { status: 'accepted', keptBy: ['Passion'] })] })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    expect(consequence().textContent).toBe(
      'Clara Grün then stands at no upcoming gathering of the project. Clara Grün stays at Generalprobe, because Clara Grün is also in the line-up of Passion.',
    )
    expect(deutsch('line-up-member-stays', { name: 'Clara Grün', title: 'Generalprobe', others: 'Passion' })).toBe('Clara Grün bleibt an Generalprobe, denn Clara Grün wirkt auch in Passion mit.')
  })

  it('sends a member outside the line-up to the page of the project', async () => {
    serve()
    server.use(http.get('*/api/projects/7/line-up/3', () => new HttpResponse(null, { status: 404 })))
    const { router } = renderApp('/projects/7/members/3')
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })

  it('sends an unknown project to the gathering list', async () => {
    serve()
    server.use(http.get('*/api/projects/8', () => new HttpResponse(null, { status: 404 })), http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })))
    const { router } = renderApp('/projects/8/members/2')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('shows the error of the route when the member fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve()
    server.use(http.get('*/api/projects/7/line-up/2', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/2')
    expect(await screen.findByText('The page is not loading right now')).toBeTruthy()
  })

  it('offers to withdraw the removal instead of asking', async () => {
    const changes = serve()
    const { container } = renderApp('/projects/7/members/2')
    await pressRemove()
    const undo = screen.getByRole('button', { name: 'Withdraw removal' })
    expect(undo.textContent).toBe('Withdraw removal (10)')
    expect(undo.querySelector('[aria-hidden="true"]')!.textContent).toBe('(10)')
    expect(undo.querySelector('.forced-colors\\:hidden')).toBeTruthy()
    expect(undo.getAttribute('data-variant')).toBe('outline')
    expect(document.activeElement).toBe(undo)
    expect(screen.getByRole('button', { name: 'Pause the time' })).toBeTruthy()
    const status = screen.getAllByRole('status').find((region) => region.querySelector('[data-variant="warning"]'))!
    expect(status.textContent).toBe('Clara Grün will be removed shortly. Press the button again to withdraw it. The page of the project opens afterwards.')
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(changes).toEqual([])
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-member-remove-undo')).toBe('Herausnehmen widerrufen')
    expect(deutsch('line-up-member-remove-pending', { name: 'Clara Grün' })).toBe(
      'Clara Grün wird gleich herausgenommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.',
    )
  })

  it('says while the time stands that nothing happens', async () => {
    serve()
    renderApp('/projects/7/members/2')
    const user = await pressRemove()
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    expect(withdrawWarning()).toBe('Clara Grün is not removed while the time stands still. Press the button again to withdraw it. The page of the project opens afterwards.')
    await user.click(screen.getByRole('button', { name: 'Let the time run' }))
    expect(withdrawWarning()).toBe('Clara Grün will be removed shortly. Press the button again to withdraw it. The page of the project opens afterwards.')
    expect(deutsch('line-up-member-remove-paused', { name: 'Clara Grün' })).toBe(
      'Clara Grün wird nicht herausgenommen, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.',
    )
  })
  it('withdraws the removal', async () => {
    const changes = serve()
    renderApp('/projects/7/members/2')
    const user = await pressRemove()
    await user.click(screen.getByRole('button', { name: 'Withdraw removal' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(changes).toEqual([])
    expect(screen.getByText('Clara Grün stays in the line-up.').closest('[role="status"]')).toBeTruthy()
    expect(deutsch('line-up-member-remove-withdrawn', { name: 'Clara Grün' })).toBe('Clara Grün wirkt weiter mit.')
  })

  it('removes after ten seconds and opens the page of the project with the notice in focus', async () => {
    const changes = serve()
    const { router } = renderApp('/projects/7/members/2')
    await pressRemove()
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(changes).toEqual([])
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(changes).toEqual([{ removedMemberIds: [2] }])
    const alert = await screen.findByText('Clara Grün was removed from the line-up.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('names a failed removal and keeps the member', async () => {
    serve()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/members/2')
    await pressRemove()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(error.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(router.state.location.pathname).toBe('/projects/7/members/2')
    expect(screen.getByRole('button', { name: 'Remove from the line-up' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Remove from the line-up' }))
    expect(screen.queryByText('Something went wrong. Try again.')).toBeNull()
  })
})
