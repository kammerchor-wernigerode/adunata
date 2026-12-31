// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetLineUpEntryMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListAskedMockHandler,
  getListLineUpMockHandler,
  getListProjectGatheringsMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, LineUpEntry, Member, MemberGathering, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { failedText, failure, gone } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, openQuestion, pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { isLocked, labelOf } from '@/testing/signs'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: null }
const oratorio: Project = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2027-03-12', lastDay: '2027-04-02', gatheringCount: 3, past: false }

function gathering(id: number, title: string, changes: Partial<MemberGathering> = {}): MemberGathering {
  return {
    id,
    title,
    start: { date: '2027-03-12' },
    end: { date: '2027-03-14' },
    daysProbable: false,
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
  notifiable: false,
  remindable: false,
  gatherings: [
    gathering(5, 'Stimmprobe', { takenOut: true }),
    gathering(6, 'Probe', { status: 'accepted' }),
    gathering(8, 'Konzert', { start: { date: '2027-04-02' }, end: { date: '2027-04-02' }, notified: false }),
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
    getListShortlistMockHandler([]),
    getListLineUpMockHandler([]),
    getListSectionsMockHandler([]),
    getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
    http.post('*/api/projects/7/line-up', async ({ request }) => {
      changes.push(await request.json())
      return HttpResponse.json({ count: 0, removed: 1 }, { status: 201 })
    }),
  )
  return changes
}

function consequence() {
  return within(screen.getByRole('heading', { level: 2, name: 'Line-up' }).closest('section')!).getAllByText(/then stands at no/)[0]!
}

describe('page of one member in a project', () => {
  it('names the member and the project and lists the sections in order', async () => {
    serve()
    const { container } = renderApp('/projects/7/members/2')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })
    await waitFor(() => expect(document.title.startsWith('Clara Grün in Weihnachtsoratorium')).toBe(true))
    expect(heading.nextElementSibling!.textContent).toBe('in the line-up')
    expect(screen.getAllByRole('heading', { level: 2 }).map((section) => section.textContent)).toEqual(['Gatherings', 'Link to the project', 'Line-up'])
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-member-title', { name: 'Clara Grün', project: 'Weihnachtsoratorium' })).toBe('Clara Grün im Projekt Weihnachtsoratorium')
    expect(deutsch('line-up-member-section')).toBe('Mitwirkung')
  })

  it('takes the wide frame', async () => {
    serve()
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })
    expect(screen.getByRole('main').className).toContain('max-w-frame')
    const block = screen.getByRole('region', { name: 'Line-up' })
    expect(block.querySelector('p')!.className).toContain('max-w-reading')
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
    const { switchTo } = renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    expect(consequence().textContent).toBe(
      'Clara Grün then stands at no upcoming gathering of the project. Clara Grün stays at Generalprobe, because Clara Grün is also in the line-up of Passion.',
    )
    switchTo('de')
    expect(screen.getByText(/Clara Grün bleibt am Treffen Generalprobe, denn Clara Grün wirkt auch im Projekt Passion mit\.$/)).toBeTruthy()
  })

  it('names the two line-ups that keep a gathering in German', async () => {
    serve({ ...clara, gatherings: [gathering(6, 'Generalprobe', { status: 'accepted', keptBy: ['Johannes', 'Passion'] })] })
    const { switchTo } = renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Line-up' })
    switchTo('de')
    expect(screen.getByText(/Clara Grün bleibt am Treffen Generalprobe, denn Clara Grün wirkt auch in den Projekten Johannes und Passion mit\.$/)).toBeTruthy()
  })

  it('shows the error of the route when the member fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve()
    server.use(http.get('*/api/projects/7/line-up/2', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/2')
    expect(await screen.findByText('The page is not loading right now')).toBeTruthy()
  })

  it('asks with the sentences of the section and sends nothing before the confirmation', async () => {
    const changes = serve()
    renderApp('/projects/7/members/2')
    const question = await openQuestion('Remove from the line-up')
    expect(
      screen.getByRole('alertdialog', {
        name: 'Remove Clara Grün from the line-up?',
        description: 'Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses.',
      }),
    ).toBe(question)
    expect(within(question).getAllByRole('button').map(labelOf)).toEqual(['Back', 'Remove from the line-up'])
    await closeQuestion()
    expect(changes).toEqual([])
    const trigger = screen.getByRole('button', { name: 'Remove from the line-up' })
    expect(trigger.getAttribute('data-variant')).toBe('outline')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(deutsch('line-up-member-remove-title', { name: 'Clara Grün' })).toBe('Clara Grün aus den Mitwirkenden nehmen?')
    expect(deutsch('line-up-member-remove')).toBe('Aus den Mitwirkenden nehmen')
  })

  it('removes after the confirmation and opens the page of the project with the notice in focus', async () => {
    const changes = serve()
    const { router } = renderApp('/projects/7/members/2')
    await confirmQuestion('Remove from the line-up')
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(changes).toEqual([{ removedMemberIds: [2] }])
    const alert = await screen.findByText('Clara Grün was removed from the line-up.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('names a failed removal in the question and keeps the member', async () => {
    serve()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/members/2')
    await expectFailureInQuestion('Remove from the line-up')
    expect(router.state.location.pathname).toBe('/projects/7/members/2')
  })

  it('shows the page for a missing record without a request when the member leaves the line-up behind the question', async () => {
    const changes = serve()
    const { queryClient, router } = renderApp('/projects/7/members/2')
    await openQuestion('Remove from the line-up')
    server.use(http.get('*/api/projects/7/line-up/2', () => new HttpResponse(null, { status: 404 })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7/line-up/2'] }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'This page does not exist' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(screen.getByText('Perhaps the member no longer takes part.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/members/2')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(changes).toEqual([])
  })

  it('names nobody removed when the server removed nobody, because the member left the line-up meanwhile', async () => {
    serve()
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 0, removed: 0 }, { status: 201 })))
    const { router } = renderApp('/projects/7/members/2')
    await confirmQuestion('Remove from the line-up')
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    expect(router.state.location.pathname).toBe('/projects/7')
    expect(screen.queryByText(/was removed from the line-up/)).toBeNull()
  })

  it('keeps the question of the removal open when the member is asked again behind it and changes the view with "Back"', async () => {
    serve()
    const { queryClient } = renderApp('/projects/7/members/2')
    await openQuestion('Remove from the line-up')
    server.use(getGetLineUpEntryMockHandler({ ...clara, asked: true, gatherings: [] }))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7/line-up/2'] }))
    expect(screen.getByRole('alertdialog', { name: 'Remove Clara Grün from the line-up?' })).toBeTruthy()
    await closeQuestion()
    expect(screen.getByRole('button', { name: 'Stop asking' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })))
  })
})

const probe: Gathering = {
  id: 6,
  title: 'Probe',
  places: ['Wernigerode'],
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

const mia: LineUpEntry = {
  memberId: 4,
  firstName: 'Mia',
  lastName: 'Zander',
  active: true,
  asked: true,
  link: { state: 'active', mail: 'sent' },
  notifiable: false,
  remindable: false,
  declines: [
    { gatheringId: 6, title: 'Probe', start: { date: '2027-03-12' }, end: { date: '2027-03-14' }, daysProbable: false, comment: 'Bin im Urlaub' },
    { gatheringId: 8, title: 'Konzert', start: { date: '2027-04-02' }, end: { date: '2027-04-02' }, daysProbable: false, comment: null },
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

function lineUpSection() {
  return screen.getByRole('region', { name: 'Line-up' })
}

function joinsMeanwhile() {
  server.use(
    http.delete('*/api/projects/7/asked/4', () => new HttpResponse(null, { status: 404 })),
    http.get('*/api/projects/7/line-up/4', () => HttpResponse.json({ ...mia, asked: false, declines: [], gatherings: [gathering(6, 'Probe')] })),
  )
}

async function headingOfLineUpView() {
  await screen.findByRole('button', { name: 'Remove from the line-up' })
  const heading = screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' })
  expect(heading.nextElementSibling!.textContent).toBe('in the line-up')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  return heading
}

describe('page of an asked member in a project', () => {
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

  it('names declined days that are not fixed yet with the mark', async () => {
    serveAsked({ ...mia, declines: [{ ...mia.declines[0]!, daysProbable: true }] })
    renderApp('/projects/7/members/4')
    const row = within(await screen.findByRole('region', { name: 'Gatherings' })).getByRole('listitem')
    expect(row.textContent).toMatch(/^ProbeProbably Fri, March 12/)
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

  it('offers "Invite again" after "Try again" when the gatherings of the project failed', async () => {
    serveAsked()
    server.use(http.get('*/api/projects/7/gatherings', failure, { once: true }))
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Try again' })
    await waitFor(() => expect(within(linkSection()).getAllByRole('alert')[0]!.textContent).toBe('Link to the project: The server did not answer. Try again in a moment.'))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await within(linkSection()).findByRole('button', { name: 'Invite again' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Link to the project' })))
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
    serve({ ...clara, gatherings: clara.gatherings.map((row) => ({ ...row, notified: false })) })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('not notified yet')
    expect(within(linkSection()).queryByRole('button')).toBeNull()
    expect(consequence().textContent).not.toContain('link')
  })

  it('invites the member again and names it in a focused notice', async () => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await confirmQuestion('Invite again')
    const notice = await screen.findByText('Mia Zander invited again.')
    expect(requests).toEqual(['invite {"memberIds":[4]}'])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(linkSection().textContent).toContain('link works, mail waits'))
    expect(deutsch('asked-invited-again', { name: 'Mia Zander' })).toBe('Mia Zander erneut eingeladen.')
  })

  it.each([
    ['a working link', 'active', ' The mail holds a new link. The old link stops working then.'],
    ['a revoked link', 'revoked', ''],
  ] as const)('asks before it invites a member with %s again', async (_, state, link) => {
    const requests = serveAsked({ ...mia, link: { state, mail: 'sent' } })
    renderApp('/projects/7/members/4')
    await openQuestion('Invite again')
    const description = `Mia Zander gets a mail with the invitation to the project Weihnachtsoratorium.${link}`
    expect(screen.getByRole('alertdialog', { name: 'Invite Mia Zander again?', description })).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Invite again' })))
    expect(deutsch('asked-invite-again-title', { name: 'Mia Zander' })).toBe('Mia Zander erneut einladen?')
    expect(deutsch('asked-invite-again-text', { name: 'Mia Zander', project: 'Messias' })).toBe('Mia Zander bekommt eine Mail mit der Einladung zum Projekt Messias.')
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
    const question = await confirmQuestion('Invite again')
    const error = await within(question).findByText('No invitation went out, because Mia Zander is inactive, in the line-up already or taken off every gathering.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium', hidden: true }).nextElementSibling!.textContent).toBe('in the line-up'))
    expect(error.isConnected).toBe(true)
    await closeQuestion()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })))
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

  it('says after "Revoke link" that the member no longer belongs to the project', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    const revoke = await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole('button', { name: 'Revoke link' })
    server.use(http.post('*/api/projects/7/members/4/revocation', gone), http.get('*/api/projects/7/line-up/4', gone))
    await userEvent.click(revoke)
    expect((await within(linkSection()).findByText('Mia Zander no longer belongs to this project.')).closest('[role="alert"]')).toBeTruthy()
  })

  it.each([
    ['"Revoke link"', () => http.post('*/api/projects/7/members/4/revocation', gone), async () => userEvent.click(screen.getByRole('button', { name: 'Revoke link' }))],
    ['"Stop asking"', () => http.delete('*/api/projects/7/asked/4', gone), async () => confirmQuestion('Stop asking')],
    ['the check of "Add to the line-up"', () => http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 1 }, { status: 201 })), async () => userEvent.click(screen.getByRole('button', { name: 'Add to the line-up' }))],
  ])('names the deleted project and not the member after %s', async (_, handler, press) => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Revoke link' })
    server.use(handler(), http.get('*/api/projects/7/line-up/4', gone), http.get('*/api/projects/7', gone))
    await press()
    const text = await screen.findByText('This project no longer exists.', { exact: false })
    expect(within(text).getByRole('link', { name: 'To the gatherings', hidden: true }).getAttribute('href')).toBe('/gatherings')
    expect(screen.queryByText('Mia Zander no longer belongs to this project.', { exact: false })).toBeNull()
  })

  it('states an addition in the language chosen afterwards', async () => {
    serveAsked()
    const { switchTo } = renderApp('/projects/7/members/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    await screen.findByText('Mia Zander is in the line-up now.')
    switchTo('de')
    expect(screen.getByText('Mia Zander wirkt jetzt mit.')).toBeTruthy()
  })

  it.each([
    ['a status 404', gone],
    ['a failure of the server', failure],
  ])('says in the question after %s that the member no longer belongs to the project', async (_, answer) => {
    serveAsked()
    renderApp('/projects/7/members/4')
    const question = await openQuestion('Stop asking')
    server.use(http.delete('*/api/projects/7/asked/4', answer), http.get('*/api/projects/7/line-up/4', gone))
    await userEvent.click(within(question).getByRole('button', { name: 'Stop asking' }))
    expect(await within(question).findByText('Mia Zander no longer belongs to this project.')).toBeTruthy()
  })

  it('names a failed addition', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    const error = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Stop asking' })).toBeTruthy()
  })

  it('returns the focus to "Add to the line-up" after a failed addition and keeps the alert at the reading width', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    const add = await screen.findByRole<HTMLButtonElement>('button', { name: 'Add to the line-up' })
    await pressWithFocusOnBody(add)
    const error = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(error.closest('[role="alert"]')!.classList.contains('max-w-reading')).toBe(true)
    await waitFor(() => expect(isLocked(add)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(add))
  })

  it('names a failed invitation in the question alone', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/invitations', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    await expectFailureInQuestion('Invite again')
    await closeQuestion()
    expect(within(linkSection()).queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('returns the focus to "Revoke link" after a failed request', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/members/4/revocation', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    const button = await within(await screen.findByRole('region', { name: 'Link to the project' })).findByRole<HTMLButtonElement>('button', { name: 'Revoke link' })
    await pressWithFocusOnBody(button)
    expect(await within(linkSection()).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(linkSection()).getByRole('button', { name: 'Revoke link' })))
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
    const error = await screen.findByText('Only active members can join the line-up.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.queryByText('Mia Zander is in the line-up now.')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Line-up' })))
  })

  it.each([
    ['answers 500', failure, failedText],
    ['throws', () => HttpResponse.error(), 'The server did not answer. Try again in a moment.'],
  ])('reads the member again and keeps the failure in the view of the line-up when the check after adding %s', async (_, firstRead, text) => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Add to the line-up' })
    let reads = 0
    let release!: () => void
    const locksSeen = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/projects/7/line-up/4', async () => {
        reads += 1
        if (reads === 1) return firstRead()
        await locksSeen
        return HttpResponse.json({ ...mia, asked: false, declines: [], gatherings: [gathering(6, 'Probe', { status: 'declined' })] })
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add to the line-up' }))
    await waitFor(() => expect(reads).toBe(2))
    expect(isLocked(screen.getByRole('button', { name: 'Add to the line-up' }))).toBe(true)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Stop asking' }).disabled).toBe(true)
    release()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Mia Zander in Weihnachtsoratorium' }).nextElementSibling!.textContent).toBe('in the line-up'))
    expect((await within(lineUpSection()).findByText(text)).closest('[role="alert"]')).toBeTruthy()
    expect(screen.queryByText('Mia Zander is in the line-up now.')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Line-up' })))
    await openQuestion('Remove from the line-up')
    expect(screen.queryByText(text)).toBeNull()
    expect(requests).toEqual(['line-up {"memberIds":[4]}'])
  })

  it('reads the member again when the answer to adding is lost', async () => {
    silenceProvokedErrors('fetch failed')
    serveAsked()
    renderApp('/projects/7/members/4')
    const add = await screen.findByRole('button', { name: 'Add to the line-up' })
    let reads = 0
    server.use(
      http.post('*/api/projects/7/line-up', () => HttpResponse.error()),
      http.get('*/api/projects/7/line-up/4', () => {
        reads += 1
        return HttpResponse.json(mia)
      }),
    )
    await userEvent.click(add)
    await screen.findByText('The server did not answer. Try again in a moment.')
    expect(reads).toBe(1)
  })

  it('keeps the failure in the view of the line-up when the answer to a saved addition is lost', async () => {
    silenceProvokedErrors('fetch failed')
    serveAsked()
    renderApp('/projects/7/members/4')
    const add = await screen.findByRole('button', { name: 'Add to the line-up' })
    joinsMeanwhile()
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.error()))
    await userEvent.click(add)
    expect(await screen.findByRole('button', { name: 'Remove from the line-up' })).toBeTruthy()
    expect((await within(lineUpSection()).findByText('The server did not answer. Try again in a moment.')).closest('[role="alert"]')).toBeTruthy()
  })

  it('opens no question in the view of the line-up until the failure of a saved addition shows', async () => {
    silenceProvokedErrors('fetch failed')
    serveAsked()
    renderApp('/projects/7/members/4')
    const add = await screen.findByRole('button', { name: 'Add to the line-up' })
    joinsMeanwhile()
    const reload = heldRequest('*/api/projects/7/gatherings')
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.error()), reload.handler)
    await userEvent.click(add)
    const remove = await screen.findByRole('button', { name: 'Remove from the line-up' })
    expect(remove.matches(':disabled')).toBe(true)
    await reload.asked()
    reload.answer(HttpResponse.json({ upcoming: [], pastAndCancelled: [] }))
    expect(await within(lineUpSection()).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(remove.matches(':disabled')).toBe(false)
  })

  it('enables the buttons again when the read after adding rejects', async () => {
    serveAsked()
    const { queryClient } = renderApp('/projects/7/members/4')
    await screen.findByRole('button', { name: 'Add to the line-up' })
    vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error('read failed'))
    await userEvent.click(screen.getByRole('button', { name: 'Add to the line-up' }))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Add to the line-up' }))).toBe(false))
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Stop asking' }).disabled).toBe(false)
  })

  it('asks before "Stop asking" and sends nothing before the confirmation', async () => {
    const requests = serveAsked()
    renderApp('/projects/7/members/4')
    await openQuestion('Stop asking')
    expect(screen.getByRole('alertdialog', { name: 'Stop asking Mia Zander?', description: 'The link to the project stops working then.' })).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    const trigger = screen.getByRole('button', { name: 'Stop asking' })
    expect(trigger.getAttribute('data-variant')).toBe('outline')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(deutsch('asked-stop-title', { name: 'Mia Zander' })).toBe('Mia Zander nicht mehr anfragen?')
    expect(deutsch('asked-stop-consequence')).toBe('Der Link zum Projekt gilt danach nicht mehr.')
  })

  it('stops asking after the confirmation and opens the page of the project with the notice in focus', async () => {
    const requests = serveAsked()
    const { router } = renderApp('/projects/7/members/4')
    await confirmQuestion('Stop asking')
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(requests).toEqual(['stop'])
    const alert = await screen.findByText('Mia Zander is no longer asked.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(deutsch('asked-stopped', { name: 'Mia Zander' })).toBe('Mia Zander ist nicht mehr angefragt.')
  })

  it('names a failed "Stop asking" in the question and keeps the member asked', async () => {
    serveAsked()
    server.use(http.delete('*/api/projects/7/asked/4', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/members/4')
    await expectFailureInQuestion('Stop asking')
    expect(router.state.location.pathname).toBe('/projects/7/members/4')
  })

  it('drops the error of a failed addition once "Stop asking" opens its question', async () => {
    serveAsked()
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/members/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Add to the line-up' }))
    await screen.findByText('The server did not answer. Try again in a moment.')
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Stop asking' }).disabled).toBe(false))
    await openQuestion('Stop asking')
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('shows the view of the line-up without an error when "Stop asking" finds the member there meanwhile', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await openQuestion('Stop asking')
    joinsMeanwhile()
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Stop asking' }))
    const heading = await headingOfLineUpView()
    await waitFor(() => expect(document.activeElement).toBe(heading))
  })

  it('keeps the question open when the member joins the line-up behind it and changes the view with "Back"', async () => {
    serveAsked()
    const { queryClient } = renderApp('/projects/7/members/4')
    await openQuestion('Stop asking')
    joinsMeanwhile()
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7/line-up/4'] }))
    expect(screen.getByRole('alertdialog', { name: 'Stop asking Mia Zander?', description: 'The link to the project stops working then.' })).toBeTruthy()
    await closeQuestion()
    const heading = await headingOfLineUpView()
    await waitFor(() => expect(document.activeElement).toBe(heading))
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

const notNotified: LineUpEntry = { ...clara, link: null, notifiable: true, gatherings: clara.gatherings.map((row) => ({ ...row, notified: false })) }

describe('actions "Send invitation" and "Send reminder" of a member of the line-up', () => {
  it('offers "Send reminder" before "Revoke link"', async () => {
    serveRemindable(remindable)
    const { container } = renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    const buttons = within(linkSection()).getAllByRole('button')
    expect(buttons.map(labelOf)).toEqual(['Send reminder', 'Revoke link'])
    expect(buttons[0]!.getAttribute('data-variant')).toBe('outline')
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-link-remind')).toBe('Erinnerung senden')
    expect(deutsch('project-link-reminded', { name: 'Clara Grün' })).toBe('Erinnerung an Clara Grün gesendet.')
  })

  it.each([
    ['a working link', remindable, ' The mail holds a new link. The old link stops working then.'],
    ['no link', { ...clara, remindable: true }, ''],
  ])('asks before it reminds a member with %s', async (_, entry, link) => {
    const requests = serveRemindable(entry)
    renderApp('/projects/7/members/2')
    await openQuestion('Send reminder')
    const description = `Clara Grün gets a mail with the reminder of the project Weihnachtsoratorium.${link}`
    expect(screen.getByRole('alertdialog', { name: 'Send reminder to Clara Grün?', description })).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send reminder' })))
    expect(deutsch('project-link-remind-title', { name: 'Clara Grün' })).toBe('Erinnerung an Clara Grün senden?')
    expect(deutsch('project-link-remind-text', { name: 'Clara Grün', project: 'Messias' })).toBe('Clara Grün bekommt eine Mail mit der Erinnerung zum Projekt Messias.')
  })

  it('sends the reminder to the member alone and names it in a focused notice', async () => {
    const requests = serveRemindable(remindable)
    renderApp('/projects/7/members/2')
    await confirmQuestion('Send reminder')
    const notice = await screen.findByText('Reminder sent to Clara Grün.')
    expect(requests).toEqual([{ memberIds: [2] }])
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(linkSection().textContent).toContain('link works, mail waits'))
    expect(within(linkSection()).getByRole('button', { name: 'Send reminder' })).toBeTruthy()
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
    const question = await confirmQuestion('Send reminder')
    const error = await within(question).findByText('No reminder went out, because Clara Grün is inactive, no longer in the line-up or has no open gathering left to answer.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(requests).toHaveLength(1)
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Link to the project', hidden: true })).queryByRole('button', { name: 'Send reminder', hidden: true })).toBeNull())
    expect(error.isConnected).toBe(true)
    await closeQuestion()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })))
    expect(screen.queryByText('Reminder sent to Clara Grün.')).toBeNull()
  })

  it('names a failed reminder in the question and reads the member again', async () => {
    serveRemindable(remindable)
    let reads = 0
    server.use(
      http.post('*/api/projects/7/reminders', () => new HttpResponse(null, { status: 500 })),
      http.get('*/api/projects/7/line-up/2', () => {
        reads += 1
        return HttpResponse.json(remindable)
      }),
    )
    renderApp('/projects/7/members/2')
    await expectFailureInQuestion('Send reminder')
    expect(reads).toBe(2)
    await closeQuestion()
    expect(within(linkSection()).queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it.each([
    ['a working link', { ...notNotified, link: remindable.link }, ' The mail holds a new link. The old link stops working then.'],
    ['no link', notNotified, ''],
  ])('asks before it sends the invitation to a member with %s who is not notified', async (_, entry, link) => {
    const requests: unknown[] = []
    serve(entry)
    server.use(
      http.get('*/api/projects/7/line-up/2', () => HttpResponse.json(entry)),
      http.post('*/api/projects/7/notifications', async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json({ count: 1 }, { status: 201 })
      }),
    )
    renderApp('/projects/7/members/2')
    await openQuestion('Send invitation')
    const description = `Clara Grün gets a mail with the invitation to the project Weihnachtsoratorium.${link}`
    expect(screen.getByRole('alertdialog', { name: 'Send invitation to Clara Grün?', description })).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitation' })))
    expect(deutsch('project-link-notify')).toBe('Einladung senden')
    expect(deutsch('project-link-notify-title', { name: 'Clara Grün' })).toBe('Einladung an Clara Grün senden?')
    expect(deutsch('project-link-notify-text', { name: 'Clara Grün', project: 'Messias' })).toBe('Clara Grün bekommt eine Mail mit der Einladung zum Projekt Messias.')
  })

  it('sends the invitation to a member who is not notified and offers the reminder afterwards', async () => {
    let entry = notNotified
    const requests: unknown[] = []
    serve(entry)
    server.use(
      http.get('*/api/projects/7/line-up/2', () => HttpResponse.json(entry)),
      http.post('*/api/projects/7/notifications', async ({ request }) => {
        requests.push(await request.json())
        entry = remindable
        return HttpResponse.json({ count: 1 }, { status: 201 })
      }),
    )
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('not notified yet')
    expect(within(linkSection()).getAllByRole('button').map(labelOf)).toEqual(['Send invitation'])
    await confirmQuestion('Send invitation')
    const notice = (await screen.findByText('Invitation sent to Clara Grün.')).closest('[data-slot="alert"]')!
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(notice.getAttribute('data-variant')).toBe('success')
    expect(requests).toEqual([{ memberIds: [2] }])
    expect(linkSection().textContent).toContain('link works, mail sent')
    expect(within(linkSection()).getAllByRole('button').map(labelOf)).toEqual(['Send reminder', 'Revoke link'])
    expect(deutsch('project-link-notified', { name: 'Clara Grün' })).toBe('Einladung an Clara Grün gesendet.')
  })

  it('says that no invitation went out to a member notified meanwhile and reads the member again', async () => {
    let entry = notNotified
    serve(entry)
    server.use(
      http.get('*/api/projects/7/line-up/2', () => HttpResponse.json(entry)),
      http.post('*/api/projects/7/notifications', () => {
        entry = remindable
        return HttpResponse.json({ count: 0 }, { status: 201 })
      }),
    )
    renderApp('/projects/7/members/2')
    const question = await confirmQuestion('Send invitation')
    const error = await within(question).findByText('No invitation went out, because Clara Grün is inactive, no longer in the line-up, notified already or has no gathering left.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    await closeQuestion()
    expect(within(linkSection()).getAllByRole('button').map(labelOf)).toEqual(['Send reminder', 'Revoke link'])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })))
    expect(screen.queryByText('Invitation sent to Clara Grün.')).toBeNull()
    expect(deutsch('project-link-notified-nobody', { name: 'Clara Grün' })).toBe(
      'Es ging keine Einladung hinaus, weil Clara Grün inaktiv ist, nicht mehr mitwirkt, schon benachrichtigt ist oder kein Treffen mehr hat.',
    )
  })

  it('reads the member again and keeps the failure when the answer to a sent invitation is lost', async () => {
    silenceProvokedErrors('fetch failed')
    let entry = notNotified
    serve(entry)
    server.use(
      http.get('*/api/projects/7/line-up/2', () => HttpResponse.json(entry)),
      http.post('*/api/projects/7/notifications', () => {
        entry = remindable
        return HttpResponse.error()
      }),
    )
    renderApp('/projects/7/members/2')
    const question = await confirmQuestion('Send invitation')
    expect((await within(question).findByText('The server did not answer. Try again in a moment.')).closest('[role="alert"]')).toBeTruthy()
    await closeQuestion()
    expect(within(linkSection()).getAllByRole('button').map(labelOf)).toEqual(['Send reminder', 'Revoke link'])
    expect(screen.queryByText('Invitation sent to Clara Grün.')).toBeNull()
  })

  it('names the missing link of a member notified by the invitation to one gathering and offers the reminder', async () => {
    serveRemindable({ ...clara, remindable: true })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('no link yet')
    expect(linkSection().textContent).not.toContain('not notified yet')
    expect(within(linkSection()).getAllByRole('button').map(labelOf)).toEqual(['Send reminder'])
    expect(deutsch('project-link-none')).toBe('noch kein Link')
  })

  it('names the missing link of a member notified only at an ended gathering', async () => {
    serve({ ...clara, gatherings: [gathering(6, 'Probe', { start: { date: '2020-03-12' }, end: { date: '2020-03-14' }, ended: true }), gathering(8, 'Konzert', { notified: false })] })
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(linkSection().textContent).toContain('no link yet')
  })

  it.each([
    ['an inactive member', { ...remindable, active: false, remindable: false }],
    ['a member without an open gathering', { ...remindable, remindable: false }],
  ])('offers no "Send reminder" to %s', async (_, entry) => {
    serveRemindable(entry)
    renderApp('/projects/7/members/2')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    expect(within(linkSection()).queryByRole('button', { name: 'Send reminder' })).toBeNull()
  })

  it('offers no "Send reminder" to an asked member', async () => {
    serveAsked()
    renderApp('/projects/7/members/4')
    await screen.findByRole('heading', { level: 2, name: 'Link to the project' })
    await within(linkSection()).findByRole('button', { name: 'Invite again' })
    expect(within(linkSection()).queryByRole('button', { name: 'Send reminder' })).toBeNull()
  })
})
