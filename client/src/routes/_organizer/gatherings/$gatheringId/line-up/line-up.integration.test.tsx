// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListLineUpAtQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getListSectionsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringLineUpMember, InvitationStatus } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { refusal } from '@/testing/answers'
import { pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const voiceTest: Gathering = {
  id: 5,
  title: 'Stimmprobe',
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

function member(invitationId: number, firstName: string, lastName: string, changes: Partial<GatheringLineUpMember> = {}): GatheringLineUpMember {
  return { invitationId, memberId: invitationId, firstName, lastName, sectionId: null, active: true, status: 'pending', notified: true, takenOut: false, ...changes }
}

const clara = member(41, 'Clara', 'Grün', { status: 'accepted', sectionId: 1 })
const ben = member(42, 'Ben', 'Adler', { notified: false })
const dora = member(43, 'Dora', 'Weiss', { takenOut: true })

/** 25 members of the line-up: seven sopranos first, then 18 others of whom 11 accepted or accepted tentatively. */
function rehearsal(): GatheringLineUpMember[] {
  return Array.from({ length: 25 }, (_, index) => {
    const status: InvitationStatus = index < 7 ? 'pending' : index < 15 ? 'accepted' : index < 18 ? 'tentative' : 'pending'
    return member(100 + index, `First${index}`, `Last${String(index).padStart(2, '0')}`, { sectionId: index < 7 ? 1 : 2, status })
  })
}

/** Serves the page "Line-up at Stimmprobe" and the overview it returns to, and records each change. */
function lineUpPage(lineUp: GatheringLineUpMember[] = [ben, clara, dora], gathering: Gathering = voiceTest) {
  const changes: unknown[] = []
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getGetGatheringMockHandler(gathering),
    getListSectionsMockHandler([
      { id: 1, name: 'Soprano' },
      { id: 2, name: 'Alto' },
    ]),
    getListInvitationsMockHandler([]),
    getListMembersMockHandler([]),
    getOverviewMockHandler({ rows: [], sections: [], cancellationMails: 0, leftToInvite: 0, totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 } }),
    http.get('*/api/gatherings/5/line-up', () => HttpResponse.json(lineUp)),
    http.post('*/api/gatherings/5/line-up', async ({ request }) => {
      const body = (await request.json()) as { takeOff: number[]; takeBack: number[] }
      changes.push(body)
      return HttpResponse.json({ takenOff: body.takeOff.length, takenBack: body.takeBack.length })
    }),
  )
  return { changes, ...renderApp('/gatherings/5/line-up') }
}

function rowTexts(): string[] {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.closest('main'))
    .map((item) => item.textContent)
}

function statusLine() {
  return screen.getByText(/stand at this gathering/, { selector: 'p:not([role])' })
}

function row(name: RegExp) {
  return screen.getByRole('checkbox', { name }).closest('li')!
}

describe('page "Line-up at this gathering"', () => {
  it('opens with heading, days, fieldset and the members who stand there ticked', async () => {
    const { container } = lineUpPage()
    const heading = await screen.findByRole('heading', { level: 1, name: 'Line-up at Stimmprobe' })
    await waitFor(() => expect(document.title.startsWith('Line-up at Stimmprobe')).toBe(true))
    expect(heading.nextElementSibling!.textContent).toBe('Fri, March 12 – Sun, March 14, 2027')
    const fieldset = screen.getByRole('group', { name: 'Line-up at this gathering' })
    expect(within(fieldset).getByRole('searchbox', { name: 'Search members by name' })).toBeTruthy()
    const show = within(fieldset).getByRole('radiogroup', { name: 'Show' })
    expect(within(show).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['All', 'At this gathering', 'Taken out'])
    expect(within(show).getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(statusLine().textContent).toBe('2 of 3 stand at this gathering')
    expect(rowTexts()).toEqual(['Ben AdlerPending, not notified yet', 'Clara GrünSopranoAccepted', 'Dora Weisstaken out'])
    expect(screen.getByRole('checkbox', { name: /Ben/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('checkbox', { name: /Clara/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('checkbox', { name: /Dora/ }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/gatherings/5')
    expect(await violations(container)).toEqual([])
    expect(deutsch('taken-out-page-title', { title: 'Stimmprobe' })).toBe('Mitwirkende am Treffen Stimmprobe')
    expect(deutsch('taken-out-legend')).toBe('Mitwirkende an diesem Treffen')
    expect(deutsch('taken-out-view')).toBe('Herausgenommen')
  })

  it('names the change in each row', async () => {
    lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Dora/ }))
    expect(row(/Clara/).textContent).toBe('Clara GrünSopranois taken out and the acceptance lapses')
    expect(row(/Ben/).textContent).toBe('Ben Adleris taken out')
    expect(row(/Dora/).textContent).toBe('Dora Weisscomes back, not notified yet')
    expect(statusLine().textContent).toBe('1 of 3 stand at this gathering, 2 are taken out, one acceptance lapses')
    expect(deutsch('taken-out-removing-lapsing')).toBe('wird herausgenommen, die Zusage verfällt')
    expect(deutsch('taken-out-removing')).toBe('wird herausgenommen')
    expect(deutsch('taken-out-coming-back')).toBe('kommt wieder dazu, noch nicht benachrichtigt')
  })

  it('counts a sectional rehearsal of 18 out of 25 and announces the line after a pause', async () => {
    lineUpPage(rehearsal())
    const clear = await screen.findByRole('button', { name: 'Clear all ticks' })
    expect(clear.getAttribute('data-variant')).toBe('outline')
    expect(statusLine().textContent).toBe('25 of 25 stand at this gathering')
    await userEvent.click(clear)
    expect(statusLine()).toBe(document.activeElement)
    expect(statusLine().getAttribute('tabindex')).toBe('-1')
    expect(screen.getAllByRole('checkbox').every((box) => box.getAttribute('aria-checked') === 'false')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Clear all ticks' })).toBeNull()
    for (let index = 0; index < 7; index++) await userEvent.click(screen.getByRole('checkbox', { name: new RegExp(`First${index} `) }))
    expect(statusLine().textContent).toBe('7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse')
    const region = screen.getAllByRole('status').find((element) => element.textContent.includes('stand at this gathering'))!
    await waitFor(() => expect(region.textContent).toBe('7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse'))
    expect(deutsch('taken-out-status', { standing: 7, total: 25 })).toBe('7 von 25 stehen an diesem Treffen')
    expect(deutsch('taken-out-clear')).toBe('Alle Häkchen entfernen')
  })

  it('names one member taken out and one acceptance in the singular', async () => {
    lineUpPage(rehearsal())
    await userEvent.click(await screen.findByRole('checkbox', { name: /First7 / }))
    expect(statusLine().textContent).toBe('24 of 25 stand at this gathering, one is taken out, one acceptance lapses')
  })

  it('saves a sectional rehearsal and opens the overview with the notice in focus', async () => {
    const { changes, router } = lineUpPage(rehearsal())
    await userEvent.click(await screen.findByRole('button', { name: 'Clear all ticks' }))
    for (let index = 0; index < 7; index++) await userEvent.click(screen.getByRole('checkbox', { name: new RegExp(`First${index} `) }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([{ takeOff: Array.from({ length: 18 }, (_, index) => 107 + index), takeBack: [] }])
    const alert = await screen.findByText('18 members of the line-up taken out.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('takes members off and back in one step', async () => {
    const { changes, router } = lineUpPage([ben, clara, dora, member(44, 'Erik', 'Berg', { takenOut: true })])
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Clara/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Dora/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Erik/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([{ takeOff: [42, 41], takeBack: [43, 44] }])
    expect(await screen.findByText('2 members of the line-up taken out. 2 are back at this gathering, not notified yet.')).toBeTruthy()
  })

  it('names a single member taken back', async () => {
    const { router } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Dora/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(await screen.findByText('One is back at this gathering, not notified yet.')).toBeTruthy()
  })

  it('names a single member taken off', async () => {
    const { router } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(await screen.findByText('One member of the line-up taken out.')).toBeTruthy()
  })

  it('keeps a member placed meanwhile ticked after the line-up reloads', async () => {
    const { queryClient } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Dora/ }))
    server.use(http.get('*/api/gatherings/5/line-up', () => HttpResponse.json([ben, clara, dora, member(44, 'Erik', 'Berg')])))
    await act(() => queryClient.invalidateQueries({ queryKey: getListLineUpAtQueryKey(5) }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Erik/ }).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('4 of 4 stand at this gathering')
  })

  it('keeps an undone tick out of a save after a reload', async () => {
    const { changes, queryClient, router } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Dora/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Dora/ }))
    server.use(http.get('*/api/gatherings/5/line-up', () => HttpResponse.json([ben, clara, { ...dora, takenOut: false }])))
    await act(() => queryClient.invalidateQueries({ queryKey: getListLineUpAtQueryKey(5) }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Dora/ }).getAttribute('aria-checked')).toBe('true'))
    expect(statusLine().textContent).toBe('3 of 3 stand at this gathering')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([])
  })

  it('keeps a row in place in its view until the view changes', async () => {
    lineUpPage()
    await userEvent.click(await screen.findByRole('radio', { name: 'At this gathering' }))
    expect(rowTexts()).toEqual(['Ben AdlerPending, not notified yet', 'Clara GrünSopranoAccepted'])
    await userEvent.click(screen.getByRole('checkbox', { name: /Clara/ }))
    expect(rowTexts()).toHaveLength(2)
    await userEvent.click(screen.getByRole('radio', { name: 'Taken out' }))
    expect(rowTexts()).toEqual(['Clara GrünSopranois taken out and the acceptance lapses', 'Dora Weisstaken out'])
  })

  it('filters by name and resets a search without a match', async () => {
    lineUpPage()
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'Zelter')
    expect(screen.getByText('No member matches the search “Zelter”.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(rowTexts()).toHaveLength(3)
    expect(document.activeElement).toBe(search)
  })

  it('names the view that leaves no row and resets it into the search field', async () => {
    lineUpPage([ben, clara])
    await userEvent.click(await screen.findByRole('radio', { name: 'Taken out' }))
    expect(screen.getByText('No member matches the filter.')).toBeTruthy()
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'xyz')
    expect(screen.getByText('No member matches the search “xyz” and the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(rowTexts()).toHaveLength(2)
    expect(document.activeElement).toBe(search)
  })

  it('says that nobody from the line-up is at the gathering, whatever the view is, and offers no reset', async () => {
    lineUpPage([])
    expect(await screen.findByText('Nobody from the line-up is at this gathering.')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Taken out' }))
    expect(screen.getByText('Nobody from the line-up is at this gathering.')).toBeTruthy()
    expect(screen.queryByText(/No member matches/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset search and filters' })).toBeNull()
    expect(deutsch('taken-out-nobody')).toBe('Von den Mitwirkenden ist niemand an diesem Treffen.')
  })

  it('returns without a request and without a notice without a change', async () => {
    const { changes, router } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([])
    await screen.findByRole('heading', { level: 1, name: 'Stimmprobe' })
    expect(screen.queryByText(/taken out\./)).toBeNull()
  })

  it('cancels to the overview without a change', async () => {
    const { changes, router } = lineUpPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
    expect(changes).toEqual([])
  })

  it('keeps every tick after a failed save and hides the error at the next tick', async () => {
    lineUpPage()
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const error = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(error.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: /Ben/ }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('checkbox', { name: /Clara/ }).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(screen.getByRole('checkbox', { name: /Dora/ }))
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('names a gathering cancelled meanwhile in the bar and keeps every tick', async () => {
    lineUpPage()
    server.use(http.post('*/api/gatherings/5/line-up', () => refusal('gathering', 'cancelled')))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByText('This gathering was cancelled in the meantime.')).closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: /Ben/ }).getAttribute('aria-checked')).toBe('false')
  })

  it('warns about the ticks before it asks for a reload', async () => {
    lineUpPage()
    server.use(http.post('*/api/gatherings/5/line-up', () => HttpResponse.json({ errors: [] }, { status: 422 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/^This was not accepted\. Note your entries/)).toBeTruthy()
  })

  it('returns the focus to "Save" after a failed save', async () => {
    lineUpPage()
    server.use(http.post('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it.each([
    ['in no project', { ...voiceTest, projectIds: [], projects: [] }],
    ['cancelled', { ...voiceTest, cancelled: true }],
    ['ended', { ...voiceTest, begun: true, ended: true }],
  ])('sends a gathering %s to its overview', async (_, gathering) => {
    const { router } = lineUpPage([], gathering)
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
  })

  it('shows the error of the route when the line-up fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    lineUpPage()
    server.use(http.get('*/api/gatherings/5/line-up', () => new HttpResponse(null, { status: 500 })))
    expect(await screen.findByText('The page is not loading right now')).toBeTruthy()
  })
})

describe('"Cancel" while the line-up is saved', () => {
  it('stays the same locked element and leaves the page only after a failure', async () => {
    const { router } = lineUpPage()
    const request = heldRequest('*/api/gatherings/5/line-up', 'post')
    server.use(request.handler)
    await userEvent.click(await screen.findByRole('checkbox', { name: /Clara/ }))
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    const save = screen.getByRole('button', { name: 'Save' })
    await userEvent.click(save)
    await waitFor(() => expect(isLocked(save)).toBe(true))
    expect(screen.getByRole('link', { name: 'Cancel' })).toBe(cancel)
    expect([cancel.getAttribute('aria-disabled'), cancel.hasAttribute('href')]).toEqual(['true', false])
    await userEvent.click(cancel, { pointerEventsCheck: 0 })
    expect(router.state.location.pathname).toBe('/gatherings/5/line-up')
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await userEvent.click(cancel)
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/5'))
  })
})
