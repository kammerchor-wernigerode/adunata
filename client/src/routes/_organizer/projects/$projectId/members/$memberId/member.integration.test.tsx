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
  getListAskedMockHandler,
  getListLineUpMockHandler,
  getListProjectGatheringsMockHandler,
  getListSectionsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, LineUpEntry, Member, MemberGathering, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations, withdrawWarning } from '@/testing/app'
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
  remindable: false,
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
    getListAskedMockHandler([]),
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
    expect(screen.getAllByRole('heading', { level: 2 }).map((section) => section.textContent)).toEqual(['Gatherings', 'Link to the project', 'Line-up'])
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
    expect(block.querySelector(':scope > [role="alert"]')!.className).toContain('max-w-reading')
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

const probe: Gathering = {
  id: 6,
  title: 'Probe',
  places: ['Wernigerode'],
  description: null,
  firstDay: '2027-03-12',
  lastDay: '2027-03-14',
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [7],
  projects: [{ id: 7, name: 'Weihnachtsoratorium' }],
  invited: false,
  invitationCount: 0,
}

const mia: LineUpEntry = {
  memberId: 4,
  firstName: 'Mia',
  lastName: 'Zander',
  active: true,
  asked: true,
  link: { state: 'active', mail: 'sent' },
  remindable: false,
  declines: [
    { gatheringId: 6, title: 'Probe', firstDay: '2027-03-12', lastDay: '2027-03-14', comment: 'Bin im Urlaub' },
    { gatheringId: 8, title: 'Konzert', firstDay: '2027-04-02', lastDay: '2027-04-02', comment: null },
  ],
  gatherings: [],
}

/** Serves the page of the asked member Mia in Weihnachtsoratorium with a gathering that takes responses, answers each action as the server does and records the requests. */
function serveAsked(initial: LineUpEntry = mia, open = true) {
  let entry = initial
  const requests: string[] = []
  const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
  serve(initial)
  server.use(
    http.get('*/api/projects/7/line-up/4', () => HttpResponse.json(entry)),
    getListProjectGatheringsMockHandler({ upcoming: [{ gathering: { ...probe, deadlinePassed: !open }, counts, otherProjects: [] }], pastAndCancelled: [] }),
    http.post('*/api/projects/7/invitations', async ({ request }) => {
      requests.push(`invite ${JSON.stringify(await request.json())}`)
      entry = { ...entry, link: { state: 'active', mail: 'waiting' } }
      return HttpResponse.json({ count: 1 }, { status: 201 })
    }),
    http.post('*/api/projects/7/members/4/revocation', () => {
      requests.push('revoke')
      entry = { ...entry, link: { state: 'revoked', mail: entry.link?.mail ?? null } }
      return new HttpResponse(null, { status: 204 })
    }),
    http.post('*/api/projects/7/line-up', async ({ request }) => {
      requests.push(`line-up ${JSON.stringify(await request.json())}`)
      entry = { ...entry, asked: false, declines: [], gatherings: [gathering(6, 'Probe', { status: 'declined' }), gathering(8, 'Konzert')] }
      return HttpResponse.json({ count: 1 }, { status: 201 })
    }),
    http.delete('*/api/projects/7/asked/4', () => {
      requests.push('stop')
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

function linkSection() {
  return screen.getByRole('region', { name: 'Link to the project' })
}

async function pressStop() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Stop asking' }))
  return user
}

describe('page of an asked member in a project', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('names the asked member, the declines, the link and the actions', async () => {
    serveAsked()
    const { container } = renderApp('/projects/7/members/4')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' })
    expect(heading.nextElementSibling!.textContent).toBe('asked')
    expect(screen.getAllByRole('heading', { level: 2 }).map((section) => section.textContent)).toEqual(['Gatherings', 'Link to the project', 'Line-up'])
    const declines = within(screen.getByRole('region', { name: 'Gatherings' })).getAllByRole('listitem')
    expect(declines.map((row) => row.textContent)).toEqual([
      'ProbeFri, March 12 – Sun, March 14, 2027Declined“Bin im Urlaub”',
      'KonzertFri, April 2, 2027Declined',
    ])
    expect(within(declines[0]!).queryByRole('link')).toBeNull()
    expect(linkSection().textContent).toContain('link works, mail sent')
    expect(await within(linkSection()).findByRole('button', { name: 'Invite again' })).toBeTruthy()
    expect(within(linkSection()).getByRole('button', { name: 'Revoke link' })).toBeTruthy()
    const lineUp = screen.getByRole('region', { name: 'Line-up' })
    expect(lineUp.textContent).toContain('Added by hand, Mia stands at every gathering.')
    expect(lineUp.textContent).toContain('The link to the project stops working then.')
    expect(within(lineUp).getByRole('button', { name: 'Stop asking' }).getAttribute('data-variant')).toBe('outline')
    expect(within(lineUp).getByRole('button', { name: 'Add to the line-up' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-link-title')).toBe('Link zum Projekt')
    expect(deutsch('asked-add')).toBe('Von Hand eintragen')
    expect(deutsch('asked-add-consequence', { firstName: 'Mia' })).toBe('Von Hand eingetragen steht Mia an jedem Treffen.')
    expect(deutsch('asked-stop')).toBe('Nicht mehr anfragen')
    expect(deutsch('asked-stop-consequence')).toBe('Der Link zum Projekt gilt danach nicht mehr.')
  })

  it('says that an asked member has no decline yet', async () => {
    serveAsked({ ...mia, declines: [] })
    renderApp('/projects/7/members/4')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Gatherings' })).closest('section')!
    expect(section.textContent).toContain('No declines yet.')
    expect(deutsch('asked-no-declines')).toBe('Noch keine Absagen.')
  })

  it('offers only "Stop asking" to an inactive asked member', async () => {
    serveAsked({ ...mia, active: false })
    renderApp('/projects/7/members/4')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' })
    expect(heading.nextElementSibling!.textContent).toBe('asked, inactive')
    const lineUp = screen.getByRole('region', { name: 'Line-up' })
    expect(within(lineUp).getByRole('button', { name: 'Stop asking' })).toBeTruthy()
    expect(within(lineUp).queryByRole('button', { name: 'Add to the line-up' })).toBeNull()
    expect(lineUp.textContent).not.toContain('Added by hand')
    expect(within(linkSection()).queryByRole('button', { name: 'Invite again' })).toBeNull()
    expect(deutsch('asked-state-inactive')).toBe('angefragt, inaktiv')
  })

  it('offers "Invite again" and no "Revoke link" for a revoked link', async () => {
    serveAsked({ ...mia, link: { state: 'revoked', mail: 'failed' } })
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('link revoked, mail failed')
    expect(await within(linkSection()).findByRole('button', { name: 'Invite again' })).toBeTruthy()
    expect(within(linkSection()).queryByRole('button', { name: 'Revoke link' })).toBeNull()
  })

  it('shows an expired link without "Revoke link" or "Invite again"', async () => {
    serveAsked({ ...mia, link: { state: 'expired', mail: 'sent' } }, false)
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('link expired, mail sent')
    await waitFor(() => expect(within(linkSection()).queryByRole('button')).toBeNull())
    expect(deutsch('invitation-link-expired')).toBe('Link abgelaufen')
  })

  it('keeps a revoked link of a past project revoked', async () => {
    serveAsked({ ...mia, link: { state: 'revoked', mail: 'sent' } }, false)
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('link revoked, mail sent')
    expect(within(linkSection()).queryByRole('button', { name: 'Revoke link' })).toBeNull()
  })

  it('offers no "Invite again" while no gathering takes responses', async () => {
    serveAsked(mia, false)
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    await waitFor(() => expect(within(linkSection()).getByRole('button', { name: 'Revoke link' })).toBeTruthy())
    expect(within(linkSection()).queryByRole('button', { name: 'Invite again' })).toBeNull()
  })

  it('shows the link of a member of the line-up who joined through it', async () => {
    serve({ ...clara, link: { state: 'active', mail: 'sent' } })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('link works, mail sent')
    expect(within(linkSection()).getByRole('button', { name: 'Revoke link' })).toBeTruthy()
    expect(within(linkSection()).queryByRole('button', { name: 'Invite again' })).toBeNull()
    expect(consequence().textContent).toBe('Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses. The link to the project stops working then.')
    expect(deutsch('line-up-member-link')).toBe('Der Link zum Projekt gilt danach nicht mehr.')
  })

  it('leaves out the sentence about the link for an expired link of a member of the line-up', async () => {
    serve({ ...clara, link: { state: 'expired', mail: 'failed' } })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('link expired, mail failed')
    expect(within(linkSection()).queryByRole('button', { name: 'Revoke link' })).toBeNull()
    expect(consequence().textContent).not.toContain('The link to the project stops working then.')
  })

  it('names a member of the line-up without a link as not notified', async () => {
    serve()
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('not notified yet')
    expect(within(linkSection()).queryByRole('button')).toBeNull()
    expect(consequence().textContent).not.toContain('link')
  })

  it('invites the member again and names it in a focused notice', async () => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await userEvent.click(await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Invite again' }))
    const notice = await screen.findByText('Mia Zander invited again.')
    expect(requests).toEqual(['invite {"memberIds":[4]}'])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(linkSection().textContent).toContain('link works, mail waits'))
    expect(deutsch('asked-invited-again', { name: 'Mia Zander' })).toBe('Mia Zander erneut eingeladen.')
  })

  it('names a failure when the server invites nobody and reads the member again', async () => {
    serveAsked()
    let reads = 0
    server.use(
      http.post('*/api/projects/7/invitations', () => HttpResponse.json({ count: 0 }, { status: 201 })),
      http.get('*/api/projects/7/line-up/4', () => {
        reads += 1
        return HttpResponse.json(reads > 1 ? { ...mia, asked: false, declines: [], gatherings: [gathering(6, 'Probe', { status: 'accepted' })] } : mia)
      }),
    )
    renderApp('/projects/7/members/4')
    await userEvent.click(await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Invite again' }))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' }).nextElementSibling!.textContent).toBe('in the line-up'))
    expect(screen.queryByText('Mia Zander invited again.')).toBeNull()
  })

  it('revokes the link and names it in a focused notice', async () => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await userEvent.click(await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Revoke link' }))
    const notice = await screen.findByText('Link of Mia Zander revoked.')
    expect(requests).toEqual(['revoke'])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    await waitFor(() => expect(linkSection().textContent).toContain('link revoked, mail sent'))
    expect(screen.getByText('“Bin im Urlaub”')).toBeTruthy()
  })

  it('adds the asked member to the line-up and shows the view of a member of the line-up', async () => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    const notice = await screen.findByText('Mia Zander is in the line-up now.')
    expect(requests).toEqual(['line-up {"memberIds":[4]}'])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' }).nextElementSibling!.textContent).toBe('in the line-up')
    expect(screen.getByRole('button', { name: 'Remove from the line-up' })).toBeTruthy()
    expect(deutsch('asked-added', { name: 'Mia Zander' })).toBe('Mia Zander wirkt jetzt mit.')
  })

  it('names a failed addition', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Stop asking' })).toBeTruthy()
  })

  it('returns the focus to "Add to the line-up" after a failed addition and keeps the alert at the reading width', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    const add = await screen.findByRole<HTMLButtonElement>('button', { name: 'Add to the line-up' })
    await pressWithFocusOnBody(add)
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')!.classList.contains('max-w-reading')).toBe(true)
    await waitFor(() => expect(add.disabled).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(add))
  })

  it.each([
    ['Invite again', 'invitations'],
    ['Revoke link', 'members/4/revocation'],
  ])('returns the focus to "%s" after a failed request', async (name, endpoint) => {
    serveAsked()
    server.use(http.post(`*/api/projects/7/${endpoint}`, () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    const button = await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole<HTMLButtonElement>('button', { name })
    await pressWithFocusOnBody(button)
    expect(await within(linkSection()).findByText('Something went wrong. Try again.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(linkSection()).getByRole('button', { name })))
  })

  it('names a failure when the server adds nobody, because the member became inactive meanwhile', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Add to the line-up' })
    server.use(
      http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 0 }, { status: 201 })),
      http.get('*/api/projects/7/line-up/4', () => HttpResponse.json({ ...mia, active: false })),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.queryByText('Mia Zander is in the line-up now.')).toBeNull()
  })

  it.each([
    ['answers 500', () => new HttpResponse(null, { status: 500 })],
    ['throws', () => HttpResponse.error()],
  ])('reads the member again when the check after adding %s', async (_, firstRead) => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Add to the line-up' })
    let reads = 0
    let release!: () => void
    const errorSeen = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/projects/7/line-up/4', async () => {
        reads += 1
        if (reads === 1) return firstRead()
        await errorSeen
        return HttpResponse.json({ ...mia, asked: false, declines: [], gatherings: [gathering(6, 'Probe', { status: 'declined' })] })
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add to the line-up' }))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add to the line-up' }).disabled).toBe(true)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Stop asking' }).disabled).toBe(true)
    release()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' }).nextElementSibling!.textContent).toBe('in the line-up'))
    expect(screen.getByRole('button', { name: 'Remove from the line-up' })).toBeTruthy()
    expect(screen.queryByText('Mia Zander is in the line-up now.')).toBeNull()
    expect(requests).toEqual(['line-up {"memberIds":[4]}'])
  })

  it('enables the buttons again when the read after adding rejects', async () => {
    serveAsked()
    const { queryClient } = renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Add to the line-up' })
    vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error('read failed'))
    await userEvent.click(screen.getByRole('button', { name: 'Add to the line-up' }))
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add to the line-up' }).disabled).toBe(false))
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Stop asking' }).disabled).toBe(false)
  })

  it('offers to withdraw "Stop asking", pauses and withdraws it', async () => {
    const requests = serveAsked()
    const { container } = renderApp('/projects/7/members/4')
    const user = await pressStop()
    const undo = screen.getByRole('button', { name: 'Withdraw stop asking' })
    expect(undo.textContent).toBe('Withdraw stop asking (10)')
    expect(undo.getAttribute('data-variant')).toBe('outline')
    expect(document.activeElement).toBe(undo)
    expect(withdrawWarning()).toBe('Mia Zander will no longer be asked shortly. Press the button again to withdraw it. The page of the project opens afterwards.')
    expect(await violations(container)).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    expect(withdrawWarning()).toBe('Mia Zander stays asked while the time stands still. Press the button again to withdraw it. The page of the project opens afterwards.')
    await user.click(screen.getByRole('button', { name: 'Withdraw stop asking' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(requests).toEqual([])
    expect(screen.getByText('Mia Zander stays asked.').closest('[role="status"]')).toBeTruthy()
    expect(deutsch('asked-stop-undo')).toBe('Nicht mehr anfragen widerrufen')
    expect(deutsch('asked-stop-pending', { name: 'Mia Zander' })).toBe('Mia Zander ist gleich nicht mehr angefragt. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.')
    expect(deutsch('asked-stop-paused', { name: 'Mia Zander' })).toBe('Mia Zander bleibt angefragt, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.')
    expect(deutsch('asked-stop-withdrawn', { name: 'Mia Zander' })).toBe('Mia Zander bleibt angefragt.')
  })

  it('stops asking after ten seconds and opens the page of the project with the notice in focus', async () => {
    const requests = serveAsked()
    const { router } = renderApp('/projects/7/members/4')
    await pressStop()
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(requests).toEqual([])
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(requests).toEqual(['stop'])
    const alert = await screen.findByText('Mia Zander is no longer asked.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(deutsch('asked-stopped', { name: 'Mia Zander' })).toBe('Mia Zander ist nicht mehr angefragt.')
  })

  it('names a failed "Stop asking" and keeps the member asked', async () => {
    serveAsked()
    server.use(http.delete('*/api/projects/7/asked/4', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/members/4')
    await pressStop()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/members/4')
    expect(screen.getByRole('button', { name: 'Stop asking' })).toBeTruthy()
  })

  it('reads the member again when "Stop asking" finds her in the line-up meanwhile', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Stop asking' })
    server.use(
      http.delete('*/api/projects/7/asked/4', () => new HttpResponse(null, { status: 404 })),
      http.get('*/api/projects/7/line-up/4', () => HttpResponse.json({ ...mia, asked: false, declines: [], gatherings: [gathering(6, 'Probe')] })),
    )
    await pressStop()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    expect(await screen.findByRole('button', { name: 'Remove from the line-up' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' }).nextElementSibling!.textContent).toBe('in the line-up')
  })
})

function serveRemindable(initial: LineUpEntry, count = 1) {
  let entry = initial
  const requests: unknown[] = []
  serve(initial)
  server.use(
    http.get('*/api/projects/7/line-up/2', () => HttpResponse.json(entry)),
    http.post('*/api/projects/7/reminders', async ({ request }) => {
      requests.push(await request.json())
      if (count > 0) entry = { ...entry, link: { state: 'active', mail: 'waiting' } }
      return HttpResponse.json({ count }, { status: 201 })
    }),
  )
  return requests
}

const remindable: LineUpEntry = { ...clara, link: { state: 'active', mail: 'sent' }, remindable: true }

describe('action "Resend" of a member of the line-up', () => {
  it('offers "Resend" before "Revoke link" with its sentence before the buttons', async () => {
    serveRemindable(remindable)
    const { container } = renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    const sentence = within(linkSection()).getByText('Resend sends the reminder of the project.')
    const buttons = within(linkSection()).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['Resend', 'Revoke link'])
    expect(buttons[0]!.getAttribute('data-variant')).toBe('outline')
    expect(sentence.compareDocumentPosition(buttons[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(deutsch('invitation-resend')).toBe('Neu senden')
    expect(deutsch('project-link-resend-hint')).toBe('Neu senden schickt die Erinnerung zum Projekt.')
    expect(deutsch('project-link-reminded', { name: 'Clara Grün' })).toBe('Erinnerung an Clara Grün gesendet.')
  })

  it('sends the reminder to the member alone and names it in a focused notice', async () => {
    const requests = serveRemindable(remindable)
    renderApp('/projects/7/members/2')
    await userEvent.click(await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Resend' }))
    const notice = await screen.findByText('Reminder sent to Clara Grün.')
    expect(requests).toEqual([{ memberIds: [2] }])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(linkSection().textContent).toContain('link works, mail waits'))
    expect(within(linkSection()).getByRole('button', { name: 'Resend' })).toBeTruthy()
  })

  it('names a failure when the server reminds nobody and reads the member again', async () => {
    const requests = serveRemindable(remindable, 0)
    let reads = 0
    server.use(
      http.get('*/api/projects/7/line-up/2', () => {
        reads += 1
        return HttpResponse.json(reads > 1 ? { ...remindable, remindable: false } : remindable)
      }),
    )
    renderApp('/projects/7/members/2')
    await userEvent.click(await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Resend' }))
    const error = await screen.findByText('Something went wrong. Try again.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(requests).toHaveLength(1)
    await waitFor(() => expect(within(linkSection()).queryByRole('button', { name: 'Resend' })).toBeNull())
    expect(screen.queryByText('Reminder sent to Clara Grün.')).toBeNull()
  })

  it('returns the focus to "Resend" after a failed reminder', async () => {
    serveRemindable(remindable)
    server.use(http.post('*/api/projects/7/reminders', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/2')
    const resend = await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole<HTMLButtonElement>('button', { name: 'Resend' })
    await pressWithFocusOnBody(resend)
    expect(await within(linkSection()).findByText('Something went wrong. Try again.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(linkSection()).getByRole('button', { name: 'Resend' })))
  })

  it('offers "Resend" and no "Revoke link" to a member added by hand with an open gathering', async () => {
    serveRemindable({ ...clara, remindable: true })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('not notified yet')
    expect(within(linkSection()).getAllByRole('button').map((button) => button.textContent)).toEqual(['Resend'])
  })

  it.each([
    ['an inactive member', { ...remindable, active: false, remindable: false }],
    ['a member without an open gathering', { ...remindable, remindable: false }],
  ])('offers neither "Resend" nor its sentence to %s', async (_, entry) => {
    serveRemindable(entry)
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(within(linkSection()).queryByRole('button', { name: 'Resend' })).toBeNull()
    expect(linkSection().textContent).not.toContain('Resend sends the reminder of the project.')
  })

  it('offers neither "Resend" nor its sentence to an asked member', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    await within(linkSection()).findByRole('button', { name: 'Invite again' })
    expect(within(linkSection()).queryByRole('button', { name: 'Resend' })).toBeNull()
    expect(linkSection().textContent).not.toContain('Resend sends the reminder of the project.')
  })
})
