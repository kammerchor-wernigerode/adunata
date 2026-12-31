// @vitest-environment jsdom
import { createMemoryHistory } from '@tanstack/react-router'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getGetGatheringQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getOverviewMockHandler,
  getReadSettingsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput } from '@/api/generated/model'
import type { Locale } from '@/l10n/bundle'
import { focusedHeading, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const rehearsal: Gathering = {
  id: 1,
  title: 'Rehearsal',
  places: [],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2027-03-12' },
  end: { date: '2027-03-12' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const cancelledConcert: Gathering = { ...rehearsal, id: 2, title: 'Concert', start: { date: '2027-04-10' }, end: { date: '2027-04-10' }, cancelled: true }
const summerParty: Gathering = { ...rehearsal, id: 3, title: 'Summer party', start: { date: '2027-06-19' }, end: { date: '2027-06-19' } }

function serve(gatherings: Gathering[]) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListGatheringsMockHandler({ upcoming: gatherings.map((gathering) => ({ gathering, counts })), past: [], projects: [] }),
    http.get('*/api/gatherings/:id', ({ params }) => HttpResponse.json(gatherings.find((gathering) => gathering.id === Number(params.id)))),
    getListMembersMockHandler([]),
    getListInvitationsMockHandler([]),
    getOverviewMockHandler({
      rows: [],
      totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
      sections: [],
      cancellationMails: 0,
      leftToInvite: 0,
    }),
  )
}

function openPageOf(id: number, gatherings: Gathering[], locale?: Locale) {
  serve(gatherings)
  return renderApp(`/gatherings/${id}`, locale)
}

const all = [rehearsal, cancelledConcert, summerParty]
const inMarch = (gathering: Gathering, day: string): Gathering => ({ ...gathering, cancelled: false, start: { date: day }, end: { date: day } })
const linkNamed = (name: string) => screen.findByRole('link', { name })

describe('links to the previous and the next gathering', () => {
  it('open the neighbour with the focus on its main heading, forward and back', async () => {
    const { router } = openPageOf(2, all)
    await userEvent.click(await linkNamed('Next gathering: Summer party'))
    await waitFor(() => expect(focusedHeading()).toBe('H1 Summer party'))
    expect(router.state.location.pathname).toBe('/gatherings/3')
    await userEvent.click(await linkNamed('Previous gathering: Concert'))
    await waitFor(() => expect(focusedHeading()).toBe('H1 Concert'))
    expect(router.state.location.pathname).toBe('/gatherings/2')
  })

  it('stand on the page of a cancelled gathering, which offers no "Edit gathering"', async () => {
    openPageOf(2, all)
    expect((await linkNamed('Previous gathering: Rehearsal')).getAttribute('href')).toBe('/gatherings/1')
    expect((await linkNamed('Next gathering: Summer party')).getAttribute('href')).toBe('/gatherings/3')
    expect(screen.queryByRole('link', { name: 'Edit gathering' })).toBeNull()
  })

  it('show the first gathering a disabled link without an address that Tab skips', async () => {
    const { container } = openPageOf(1, all)
    const next = await linkNamed('Next gathering: Concert')
    const previous = await linkNamed('Previous gathering')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('href')).toBe(false)
    expect(previous.hasAttribute('aria-current')).toBe(false)
    next.focus()
    await userEvent.tab({ shift: true })
    expect(document.activeElement).not.toBe(previous)
    expect(document.activeElement?.compareDocumentPosition(previous)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(await violations(container)).toEqual([])
  })

  it('leave "Edit gathering" as the first control after the main heading', async () => {
    openPageOf(1, all)
    await linkNamed('Next gathering: Concert')
    screen.getByRole('heading', { level: 1 }).focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Edit gathering' }))
  })

  it('follow the new order after the first gathering moves behind the others', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 2, 1, 12))
    onTestFinished(() => void vi.useRealTimers())
    const gatherings = [inMarch(rehearsal, '2027-03-12'), inMarch(cancelledConcert, '2027-03-14'), inMarch(summerParty, '2027-03-16')]
    openPageOf(1, gatherings)
    server.use(
      getListGatheringsMockHandler(() => ({ upcoming: gatherings.map((gathering) => ({ gathering, counts })), past: [], projects: [] })),
      getListProjectsMockHandler([]),
      getGetGatheringCountsMockHandler(counts),
      getReadSettingsMockHandler({ settings: [], mailPasswordSet: true }),
      http.put('*/api/gatherings/1', async ({ request }) => {
        const { title, start, end } = (await request.json()) as GatheringInput
        gatherings[0] = { ...rehearsal, title, start: { date: start.date! }, end: { date: end.date! } }
        return HttpResponse.json(gatherings[0])
      }),
    )
    await linkNamed('Next gathering: Concert')
    await userEvent.click(screen.getByRole('link', { name: 'Edit gathering' }))
    await userEvent.click(await screen.findByLabelText('First day'))
    await userEvent.click(within(await screen.findByRole('grid', { name: 'First day' })).getByText('20'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await linkNamed('Previous gathering: Summer party')).getAttribute('href')).toBe('/gatherings/3')
    expect((await linkNamed('Next gathering')).getAttribute('aria-disabled')).toBe('true')
  })

  it('leave the notice about invited members behind when Back leads to its gathering again', async () => {
    serve(all)
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/gatherings/1', { invited: 2 })
    const { queryClient } = renderApp(history)
    await screen.findByText('2 members invited.')
    await userEvent.click(await linkNamed('Next gathering: Concert'))
    await screen.findByRole('heading', { level: 1, name: 'Concert' })
    queryClient.removeQueries({ queryKey: getGetGatheringQueryKey(1) })
    const first = heldRequest('*/api/gatherings/1')
    server.use(first.handler)
    act(() => history.back())
    await first.asked()
    expect(screen.getByRole('heading', { level: 1, name: 'Concert' })).toBeTruthy()
    expect(screen.queryByText('2 members invited.')).toBeNull()
  })

  it('have German names with the whole title', async () => {
    openPageOf(2, all, 'de')
    const navigation = await screen.findByRole('navigation', { name: 'Voriges und nächstes Treffen' })
    await within(navigation).findByRole('link', { name: 'Voriges Treffen: Rehearsal' })
    expect(within(navigation).getByRole('link', { name: 'Nächstes Treffen: Summer party' })).toBeTruthy()
  })

  it('are disabled in German at the only gathering', async () => {
    openPageOf(1, [rehearsal], 'de')
    expect((await linkNamed('Voriges Treffen')).getAttribute('aria-disabled')).toBe('true')
    expect((await linkNamed('Nächstes Treffen')).getAttribute('aria-disabled')).toBe('true')
  })
})
