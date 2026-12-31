// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput } from '@/api/generated/model'
import { renderApp, violations } from '@/testing/app'
import { emulateCoarsePointer } from '@/testing/fields'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { plain } from '@/testing/plain'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const tour: Gathering = {
  id: 1,
  title: 'Tour',
  places: ['Harz'],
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

const project = { id: 3, name: 'Passion', description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 2, 1, 12) })
  emulateCoarsePointer()
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListProjectsMockHandler([project]),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getListInvitationsMockHandler([]),
    getListMembersMockHandler([]),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }),
  )
})

afterEach(() => {
  vi.useRealTimers()
})

const input = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Places (optional)' })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

function mark(of: 'places' | 'days') {
  return screen.getByRole<HTMLButtonElement>('checkbox', { name: { places: 'Not fixed yet: places', days: 'Not fixed yet: start and end' }[of] })
}

function ticks() {
  return { places: mark('places').ariaChecked, days: mark('days').ariaChecked }
}

async function openStored(stored: Partial<Gathering>) {
  server.use(getGetGatheringMockHandler({ ...tour, ...stored }))
  const rendered = renderApp('/gatherings/1/edit')
  await screen.findByRole('combobox', { name: 'Places (optional)' })
  return rendered
}

async function openNew() {
  renderApp('/gatherings/new')
  await screen.findByLabelText('Title')
}

async function fillIn() {
  await userEvent.type(screen.getByLabelText('Title'), 'Tour')
  await userEvent.type(input(), 'Harz')
  fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2027-03-12' } })
  fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-03-14' } })
  await userEvent.click(mark('places'))
  await userEvent.click(mark('days'))
}

function answering(...answers: ((sent: GatheringInput) => Response)[]) {
  const requests: GatheringInput[] = []
  const answer = async ({ request }: { request: Request }) => {
    const sent = (await request.json()) as GatheringInput
    requests.push(sent)
    return answers[requests.length - 1]!(sent)
  }
  server.use(http.post('*/api/gatherings', answer), http.put('*/api/gatherings/1', answer))
  return requests
}

const stored = ({ placesProbable = false, daysProbable = false, projectIds }: GatheringInput) => HttpResponse.json({ ...tour, placesProbable, daysProbable, projectIds })
const refused = () => HttpResponse.json({ errors: [{ field: 'title', code: 'invalid' }] }, { status: 422 })
const marksOf = (requests: GatheringInput[]) => requests.map(({ placesProbable, daysProbable }) => [placesProbable, daysProbable])

describe('checkboxes for places and days that are not fixed yet', () => {
  it('have no tick and no description in a new gathering', async () => {
    const { container } = renderApp('/gatherings/new')
    await screen.findByLabelText('Title')
    expect(ticks()).toEqual({ places: 'false', days: 'false' })
    expect([mark('places'), mark('days')].map((checkbox) => checkbox.hasAttribute('aria-describedby'))).toEqual([false, false])
    expect(await violations(container)).toEqual([])
  })

  it('stand below the places and between the end and the day strip', async () => {
    await openStored({})
    const strip = screen.getByRole('img', { name: /March 12/ })
    const order = [input(), mark('places'), screen.getByLabelText('First day'), screen.getByLabelText('End (optional)'), mark('days'), strip]
    order.slice(1).forEach((element, index) => expect(order[index]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy())
  })

  it.each([
    [{ daysProbable: true }, { places: 'false', days: 'true' }],
    [{ placesProbable: true }, { places: 'true', days: 'false' }],
  ])('show the stored marks %j', async (marks, expected) => {
    await openStored(marks)
    expect(ticks()).toEqual(expected)
  })

  it('leave the day strip without a line about the mark', async () => {
    await openStored({})
    await userEvent.click(mark('days'))
    expect(screen.getByRole('img', { name: /March 12/ })).toBeTruthy()
    expect(screen.queryByText(/^Probably/)).toBeNull()
  })

  it.each([
    ['en', 'Not fixed yet', 'Not fixed yet: places', 'Not fixed yet', 'Not fixed yet: start and end'],
    ['de', 'Stehen noch nicht fest', 'Stehen noch nicht fest: Orte', 'Steht noch nicht fest', 'Steht noch nicht fest: Beginn und Ende'],
  ] as const)('have names in %s that differ and start with the visible label', async (language, placesLabel, placesName, daysLabel, daysName) => {
    server.use(getGetGatheringMockHandler(tour))
    renderApp('/gatherings/1/edit', language)
    const places = await screen.findByRole<HTMLButtonElement>('checkbox', { name: placesName })
    const days = screen.getByRole<HTMLButtonElement>('checkbox', { name: daysName })
    expect([places, days].map((checkbox) => checkbox.labels[0]?.textContent)).toEqual([placesLabel, daysLabel])
  })
})

describe('marks in a save', () => {
  it('are sent as ticked', async () => {
    const requests = answering(stored)
    await openStored({ placesProbable: true })
    await userEvent.click(mark('places'))
    await userEvent.click(mark('days'))
    await press('Save')
    await waitFor(() => expect(marksOf(requests)).toEqual([[false, true]]))
  })

  it('are sent again with the decision about the mail', async () => {
    const requests = answering(() => HttpResponse.json({ count: 3, replaces: false }, { status: 409 }), stored)
    await openStored({ placesProbable: true, daysProbable: true })
    await userEvent.click(mark('places'))
    await press('Save')
    await screen.findByRole('dialog', { name: 'Send a mail about the change?' })
    await press('Save and send mail')
    await waitFor(() => expect(marksOf(requests)).toEqual([
      [false, true],
      [false, true],
    ]))
  })

  it('are sent from the step "Check the change"', async () => {
    server.use(
      http.post('*/api/gatherings/:id/join-check', () =>
        HttpResponse.json({ invitedCount: 3, projects: [{ id: 3, name: 'Passion', entering: 3, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0, oldLink: false }], leaving: [], confirmation: 'first' }),
      ),
      getGetGatheringCountsMockHandler(pendingInvitations(3)),
    )
    const requests = answering(stored)
    await openStored({})
    await userEvent.click(mark('places'))
    await userEvent.click(mark('days'))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Passion' }))
    await press('Save')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(marksOf(requests)).toEqual([[true, true]]))
  })

  it('hold no mark of the places once the last place is gone', async () => {
    const requests = answering(stored)
    await openStored({ placesProbable: true })
    await press('Remove Harz')
    await press('Save')
    await waitFor(() => expect(marksOf(requests)).toEqual([[false, false]]))
  })
})

describe('checkbox of the places', () => {
  it('is disabled for an empty field and can be ticked with typed text', async () => {
    await openNew()
    expect(mark('places').disabled).toBe(true)
    await userEvent.type(input(), 'Harz')
    expect(mark('places').disabled).toBe(false)
    await userEvent.click(mark('places'))
    expect(mark('places').ariaChecked).toBe('true')
  })

  it('loses its tick with the only place and has it again with the next one', async () => {
    await openStored({})
    await userEvent.click(mark('places'))
    await press('Remove Harz')
    expect([mark('places').disabled, mark('places').ariaChecked]).toEqual([true, 'false'])
    await userEvent.type(input(), 'Celle{Enter}')
    expect([mark('places').disabled, mark('places').ariaChecked]).toEqual([false, 'true'])
  })

  it('keeps its tick while the only place is open for changes', async () => {
    await openStored({ placesProbable: true })
    await press('Change Harz')
    expect(input().value).toBe('Harz')
    expect([mark('places').disabled, mark('places').ariaChecked]).toEqual([false, 'true'])
  })
})

describe('marks after "Save & add another"', () => {
  it('stay for the places and go for the days, whose notice names the mark', async () => {
    const requests = answering(stored)
    await openNew()
    await fillIn()
    await press('Save & add another')
    const notice = (await screen.findByRole('link', { name: 'Tour' })).closest('p')
    expect(plain(notice?.textContent)).toBe('Tour, probably Fri, March 12 – Sun, March 14, 2027 saved.')
    expect(marksOf(requests)).toEqual([[true, true]])
    expect(screen.getByRole('button', { name: 'Change Harz' })).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('First day').value).toBe('')
    expect(ticks()).toEqual({ places: 'true', days: 'false' })
  })

  it('do not bring back a tick for the places that the save did not store', async () => {
    const requests = answering((sent) => HttpResponse.json({ ...tour, places: sent.places, placesProbable: false }))
    await openNew()
    await fillIn()
    await press('Remove Harz')
    await press('Save & add another')
    await screen.findByRole('link', { name: 'Tour' })
    expect(marksOf(requests)).toEqual([[false, true]])
    await userEvent.type(input(), 'Celle')
    expect([mark('places').disabled, mark('places').ariaChecked]).toEqual([false, 'false'])
  })

  it('both stay when the save is refused', async () => {
    const requests = answering(refused)
    await openNew()
    await fillIn()
    await press('Save & add another')
    await waitFor(() => expect(screen.getByLabelText('Title').ariaInvalid).toBe('true'))
    expect(requests).toHaveLength(1)
    expect(ticks()).toEqual({ places: 'true', days: 'true' })
  })
})
