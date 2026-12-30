// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering } from '@/api/generated/model'
import type { Locale } from '@/l10n/bundle'
import { focusedHeading, renderApp, violations } from '@/testing/app'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const rehearsal: Gathering = {
  id: 1,
  title: 'Rehearsal',
  places: [],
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

function openPageOf(id: number, gatherings: Gathering[], locale?: Locale) {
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
    }),
  )
  return renderApp(`/gatherings/${id}`, locale)
}

const all = [rehearsal, cancelledConcert, summerParty]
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
