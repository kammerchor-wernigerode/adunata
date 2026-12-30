// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListGatheringsQueryKey, getListLineUpQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListAskedMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectGatheringsMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, LineUpMember, ListedProject, Member, ProjectGathering } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: null }
const clara: Member = { ...ada, id: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 1 }
const ben: Member = { ...ada, id: 3, firstName: 'Ben', lastName: 'Grün' }
const dora: Member = { ...ada, id: 4, firstName: 'Dora', lastName: 'Weiss', active: false }
const erik: Member = { ...ada, id: 5, firstName: 'Erik', lastName: 'Berg', active: false }
const hannah: Member = { ...ada, id: 6, firstName: 'Hannah', lastName: 'Grünewald', sectionId: 1 }

function inLineUp(member: Member): LineUpMember {
  return { memberId: member.id, firstName: member.firstName, lastName: member.lastName, sectionId: member.sectionId ?? null, active: member.active, counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }, lapsingAcceptances: 0, notifiable: false, remindable: false, linkActive: false }
}

const oratorio: ListedProject = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2027-03-12', lastDay: '2027-04-02', gatheringCount: 4, past: false, activeLineUpCount: 0 }

const weekend: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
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

function upcoming(count: number): ProjectGathering[] {
  return Array.from({ length: count }, (_, index) => ({
    gathering: { ...weekend, id: 5 + index },
    counts: { accepted: 0, tentative: 0, declined: 0, pending: 2, notified: 0 },
    otherProjects: [],
  }))
}

type Options = { gatherings?: number; claraLapsing?: number; links?: number[] }

/** Serves the page "Set line-up" of Weihnachtsoratorium, the page of the project and the overview of the gathering it may return to, and records each saved line-up. */
function serve({ gatherings = 3, claraLapsing = 0, links = [] }: Options = {}) {
  const saved: unknown[] = []
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetProjectMockHandler(oratorio),
    getListMembersMockHandler([ada, clara, ben, dora, erik, hannah]),
    getListSectionsMockHandler([{ id: 1, name: 'Alto' }]),
    getListAskedMockHandler([]),
    getListLineUpMockHandler([{ ...inLineUp(erik), linkActive: links.includes(erik.id) }, { ...inLineUp(clara), lapsingAcceptances: claraLapsing, linkActive: links.includes(clara.id) }]),
    getListProjectGatheringsMockHandler({ upcoming: upcoming(gatherings), pastAndCancelled: [{ ...upcoming(1)[0]!, gathering: { ...weekend, id: 9, ended: true } }] }),
    getGetGatheringMockHandler(weekend),
    getListInvitationsMockHandler([]),
    getListLineUpAtMockHandler([]),
    getListProjectsMockHandler([oratorio]),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0 }),
    http.post('*/api/projects/7/line-up', async ({ request }) => {
      const body = (await request.json()) as { removedMemberIds?: number[] }
      saved.push(body)
      return HttpResponse.json({ count: 2, removed: body.removedMemberIds?.length ?? 0 }, { status: 201 })
    }),
  )
  return saved
}

function lineUpPage(at: string, options: Options = {}) {
  const saved = serve(options)
  return { saved, ...renderApp(at) }
}

function rowTexts(): string[] {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.closest('main'))
    .map((item) => item.textContent)
}

function statusLine() {
  return screen.getByText(/in the line-up(,|$)/, { selector: 'p:not([role])' })
}

describe('page "Set line-up"', () => {
  it('opens with heading, tab, fieldset and the line-up ticked', async () => {
    const { container } = lineUpPage('/projects/7/line-up')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Line-up of Weihnachtsoratorium' })
    await waitFor(() => expect(document.title.startsWith('Line-up of Weihnachtsoratorium')).toBe(true))
    expect(heading.parentElement!.querySelector('p')).toBeNull()
    const fieldset = screen.getByRole('group', { name: 'Line-up' })
    const search = within(fieldset).getByRole('searchbox', { name: 'Search members by name' })
    expect(search.getAttribute('placeholder')).toBe('Search name')
    const show = within(fieldset).getByRole('radiogroup', { name: 'Show' })
    expect(within(show).getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(within(show).getByRole('radio', { name: 'Line-up' })).toBeTruthy()
    expect(statusLine().textContent).toBe('2 of 5 in the line-up')
    const ticked = screen.getAllByRole('checkbox').filter((box) => box.getAttribute('aria-checked') === 'true')
    expect(ticked.map((box) => box.closest('li')!.textContent)).toEqual(['Erik Bergin the line-up, Inactive', 'Clara SchumannAltoin the line-up'])
    expect(rowTexts()).toEqual(['Erik Bergin the line-up, Inactive', 'Ben Grün', 'Hannah GrünewaldAlto', 'Ada Lovelace', 'Clara SchumannAltoin the line-up'])
    expect(screen.queryByText(/Dora/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('data-variant')).toBe('default')
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/projects/7')
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-page-title', { name: 'Weihnachtsoratorium' })).toBe('Mitwirkende im Projekt Weihnachtsoratorium')
    expect(deutsch('line-up-legend')).toBe('Mitwirkende')
    expect(deutsch('line-up-in')).toBe('wirkt mit')
  })

  it('names a removal with the acceptances that lapse in the row and the status line', async () => {
    lineUpPage('/projects/7/line-up', { claraLapsing: 3 })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    expect(screen.getByRole('checkbox', { name: /Clara/ }).closest('li')!.textContent).toBe('Clara SchumannAltois removed, 3 acceptances lapse')
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one is removed, 3 acceptances lapse')
    await userEvent.click(screen.getByRole('checkbox', { name: /Erik/ }))
    expect(screen.getByRole('checkbox', { name: /Erik/ }).closest('li')!.textContent).toBe('Erik Bergis removed')
    await userEvent.click(screen.getByRole('checkbox', { name: /Ben Grün/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one joins, 2 are removed, 3 acceptances lapse')
    expect(deutsch('line-up-removed')).toBe('wird herausgenommen')
    expect(deutsch('line-up-removed-lapsing', { count: 3 })).toBe('wird herausgenommen, 3 Zusagen verfallen')
    expect(deutsch('line-up-removed-lapsing', { count: 1 })).toBe('wird herausgenommen, eine Zusage verfällt')
    expect(deutsch('line-up-status-removing', { count: 1 })).toBe('einer wird herausgenommen')
    expect(deutsch('line-up-status-lapsing', { count: 3 })).toBe('3 Zusagen verfallen')
  })

  it('names one acceptance that lapses', async () => {
    lineUpPage('/projects/7/line-up', { claraLapsing: 1 })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    expect(screen.getByRole('checkbox', { name: /Clara/ }).closest('li')!.textContent).toBe('Clara SchumannAltois removed, one acceptance lapses')
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one is removed, one acceptance lapses')
  })

  it('names the links to the project that stop working at the end of the status line', async () => {
    lineUpPage('/projects/7/line-up', { claraLapsing: 3, links: [clara.id, erik.id] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Erik/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, 2 are removed, 3 acceptances lapse, 2 links to the project stop working')
    expect(deutsch('line-up-status-links', { count: 2 })).toBe('2 Links zum Projekt gelten nicht mehr')
    expect(deutsch('line-up-status-links', { count: 1 })).toBe('ein Link zum Projekt gilt nicht mehr')
  })

  it('names one link to the project that stops working and announces it', async () => {
    lineUpPage('/projects/7/line-up', { links: [clara.id] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one is removed, one link to the project stops working')
    const region = screen.getAllByRole('status').find((status) => status.textContent.includes('in the line-up'))!
    await waitFor(() => expect(region.textContent).toBe('2 of 5 in the line-up, one is removed, one link to the project stops working'))
  })

  it('counts no link to the project that does not work', async () => {
    lineUpPage('/projects/7/line-up', { links: [erik.id] })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one is removed')
  })

  it('saves joins and removals in one step and names both in the notice', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Hannah/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Erik/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(saved).toEqual([{ memberIds: [3, 6], removedMemberIds: [5, 2] }])
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet. 2 were removed.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(deutsch('line-up-saved-removed', { count: 3 })).toBe('3 sind herausgenommen.')
  })

  it('names a single removal after saving', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', async ({ request }) => {
      saved.push(await request.json())
      return HttpResponse.json({ count: 0, removed: 1 }, { status: 201 })
    }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(saved).toEqual([{ memberIds: [], removedMemberIds: [2] }])
    expect(await screen.findByText('Line-up saved. One was removed.')).toBeTruthy()
    expect(deutsch('line-up-saved-removed', { count: 1 })).toBe('Einer ist herausgenommen.')
  })

  it('names no removal that the server did not make', async () => {
    const { router } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 0, removed: 0 }, { status: 201 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(await screen.findByText('Line-up saved.')).toBeTruthy()
    expect(screen.queryByText(/was removed/)).toBeNull()
  })

  it('keeps a member who joins meanwhile ticked after the line-up reloads', async () => {
    const { queryClient } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Hannah/ }))
    server.use(getListLineUpMockHandler([inLineUp(erik), inLineUp(ben), inLineUp(clara)]))
    await act(() => queryClient.invalidateQueries({ queryKey: getListLineUpQueryKey(7) }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Ben Grün/ }).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('3 of 5 in the line-up, one joins')
  })

  it('keeps an undone tick out of a save after a reload', async () => {
    const { queryClient } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Ben Grün/ }))
    server.use(getListLineUpMockHandler([inLineUp(erik), inLineUp(ben), inLineUp(clara)]))
    await act(() => queryClient.invalidateQueries({ queryKey: getListLineUpQueryKey(7) }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Ben Grün/ }).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('3 of 5 in the line-up')
  })

  it('names the names at the weight 500', async () => {
    lineUpPage('/projects/7/line-up')
    await screen.findByRole('checkbox', { name: /Ben Grün/ })
    expect(screen.getByText('Ben Grün').className).toContain('font-medium')
  })

  it('takes the wide frame', async () => {
    lineUpPage('/projects/7/line-up?gathering=5')
    await screen.findByRole('checkbox', { name: /Ben Grün/ })
    expect(screen.getByRole('main').className).toContain('max-w-frame')
    expect(screen.getByText(/^Whoever you add takes part/).className).toContain('max-w-reading')
  })

  it('counts the ticks in the status line and marks a ticked row', async () => {
    lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, one joins')
    expect(screen.getByRole('checkbox', { name: /Ben Grün/ }).closest('li')!.textContent).toContain('joins')
    await userEvent.click(screen.getByRole('checkbox', { name: /Hannah/ }))
    expect(statusLine().textContent).toBe('2 of 5 in the line-up, 2 join')
    const region = screen.getAllByRole('status').find((element) => element.textContent.includes('in the line-up'))!
    await waitFor(() => expect(region.textContent).toBe('2 of 5 in the line-up, 2 join'))
    expect(deutsch('line-up-status', { members: 25, total: 58 })).toBe('25 von 58 wirken mit')
    expect(deutsch('line-up-status-joining', { count: 2 })).toBe('2 kommen dazu')
    expect(deutsch('line-up-status-joining', { count: 1 })).toBe('einer kommt dazu')
    expect(deutsch('line-up-joins')).toBe('kommt dazu')
  })

  it('filters by name and resets a search without a match', async () => {
    lineUpPage('/projects/7/line-up')
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'Grün')
    expect(rowTexts()).toEqual(['Ben Grün', 'Hannah GrünewaldAlto'])
    await userEvent.clear(search)
    await userEvent.type(search, 'Zelter')
    expect(screen.getByText('No member matches the search “Zelter”.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(rowTexts()).toHaveLength(5)
    expect(document.activeElement).toBe(search)
  })

  it('names the view that leaves no row and resets it into the search field', async () => {
    lineUpPage('/projects/7/line-up')
    server.use(getListLineUpMockHandler([]))
    await userEvent.click(await screen.findByRole('radio', { name: 'Line-up' }))
    expect(screen.getByText('No member matches the filter.')).toBeTruthy()
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'xyz')
    expect(screen.getByText('No member matches the search “xyz” and the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(rowTexts().length).toBeGreaterThan(0)
    expect(document.activeElement).toBe(search)
  })

  it('shows the line-up and the ticks of the moment in the view "Line-up"', async () => {
    lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Line-up' }))
    expect(rowTexts()).toEqual(['Erik Bergin the line-up, Inactive', 'Ben Grünjoins', 'Clara SchumannAltoin the line-up'])
  })

  it('saves from the page of the project and returns there with the notice in focus', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Hannah/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(saved).toEqual([{ memberIds: [3, 6], removedMemberIds: [] }])
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('says only that the line-up is saved when no gathering gains a member', async () => {
    const { router } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 0, removed: 0 }, { status: 201 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(await screen.findByText('Line-up saved.')).toBeTruthy()
  })

  it('focuses the plain notice when two members join and the answer counts none', async () => {
    const { router } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => HttpResponse.json({ count: 0, removed: 0 }, { status: 201 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Hannah/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    const alert = await screen.findByText('Line-up saved.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('returns without a notice and without a request without a change', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (2)' })
    expect(saved).toEqual([])
    expect(screen.queryByText(/Line-up saved/)).toBeNull()
  })

  it('keeps every tick after a failed save and hides the error at the next tick', async () => {
    lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const error = await screen.findByText('Adunata did not answer. Try again in a moment.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(error.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('checkbox', { name: /Ben Grün/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('heading', { level: 1, name: 'Line-up of Weihnachtsoratorium' })).toBeTruthy()
    await userEvent.click(screen.getByRole('checkbox', { name: /Hannah/ }))
    expect(screen.queryByText('Adunata did not answer. Try again in a moment.')).toBeNull()
  })

  it('returns the focus to "Save" after a failed save', async () => {
    lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('locks the ticks and "Cancel" while it saves and reloads the gathering list', async () => {
    const answers: ((value: Response) => void)[] = []
    const { router, queryClient } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => new Promise<Response>((resolve) => answers.push(resolve))))
    queryClient.setQueryData(getListGatheringsQueryKey(), { status: 200, data: { upcoming: [], past: [], projects: [] }, headers: new Headers() })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Hannah/ }).hasAttribute('disabled')).toBe(true))
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    expect([cancel.getAttribute('aria-disabled'), cancel.hasAttribute('href')]).toEqual(['true', false])
    await userEvent.click(cancel, { pointerEventsCheck: 0 })
    expect(router.state.location.pathname).toBe('/projects/7/line-up')
    answers[0]!(HttpResponse.json({ count: 1, removed: 0 }, { status: 201 }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(queryClient.getQueryState(getListGatheringsQueryKey())?.isInvalidated).toBe(true)
  })

  it('sends a save to a project deleted meanwhile to the gathering list', async () => {
    const { router } = lineUpPage('/projects/7/line-up')
    server.use(http.post('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 404 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('cancels to the page of the project without a change', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(saved).toEqual([])
  })

  it('names the open gatherings of the project when opened from the overview of a gathering', async () => {
    lineUpPage('/projects/7/line-up?gathering=5')
    expect(await screen.findByText('Whoever you add takes part in the whole project and stands at its 3 gatherings.')).toBeTruthy()
    expect(deutsch('line-up-whole-project', { count: 3 })).toBe('Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinen 3 Treffen.')
  })

  it('names the one open gathering of the project', async () => {
    lineUpPage('/projects/7/line-up?gathering=5', { gatherings: 1 })
    expect(await screen.findByText('Whoever you add takes part in the whole project and stands at its one gathering.')).toBeTruthy()
    expect(deutsch('line-up-whole-project', { count: 1 })).toBe('Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinem einen Treffen.')
  })

  it('cancels and saves back to the overview it was opened from', async () => {
    const { saved, router } = lineUpPage('/projects/7/line-up?gathering=5')
    const cancel = await screen.findByRole('link', { name: 'Cancel' })
    expect(cancel.getAttribute('href')).toBe('/gatherings/5')
    await userEvent.click(cancel)
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(saved).toEqual([])
    await router.navigate({ to: '/projects/$projectId/line-up', params: { projectId: '7' }, search: { gathering: 5 } })
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben Grün/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(saved).toEqual([{ memberIds: [3], removedMemberIds: [] }])
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('sends an unknown project to the gathering list', async () => {
    serve()
    server.use(http.get('*/api/projects/:id', () => new HttpResponse(null, { status: 404 })))
    const { router } = renderApp('/projects/8/line-up')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('goes to the gathering list when the project is deleted while the page is open', async () => {
    const { router, queryClient } = lineUpPage('/projects/7/line-up')
    await screen.findByRole('heading', { level: 1, name: 'Line-up of Weihnachtsoratorium' })
    server.use(
      http.get('*/api/projects/7', () => new HttpResponse(null, { status: 404 })),
      http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 404 })),
    )
    await act(() => queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith('/api/projects/7') }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(screen.queryByText('The page is not loading right now')).toBeNull()
  })

  it('shows the error of the route when the line-up fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve()
    server.use(http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7/line-up')
    expect(await screen.findByText('The page is not loading right now')).toBeTruthy()
  })
})
