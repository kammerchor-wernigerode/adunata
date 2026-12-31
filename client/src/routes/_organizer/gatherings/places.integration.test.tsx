// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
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
import type { Gathering, GatheringInput, ListedGathering } from '@/api/generated/model'
import { renderApp, violations } from '@/testing/app'
import { chooseToday } from '@/testing/fields'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const twoPlaces: Gathering = {
  id: 1,
  title: 'Rehearsal weekend',
  places: ['Köln', 'Düsseldorf'],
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

const emptyOverview = { rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }

function signedIn() {
  server.use(
    getLegalLinksMockHandler({}),
    getListProjectsMockHandler([]),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
  )
}

/** Answers each save with the stored gathering and returns what the form sent. */
function storing() {
  const sent: GatheringInput[] = []
  const answer =
    (id: number, status: number) =>
    async ({ request }: { request: Request }) => {
      const body = (await request.json()) as GatheringInput
      sent.push(body)
      return HttpResponse.json({ ...twoPlaces, ...body, id }, { status })
    }
  server.use(http.post('*/api/gatherings', answer(20, 201)), http.put('*/api/gatherings/1', answer(1, 200)))
  return sent
}

function input() {
  return screen.getByRole<HTMLInputElement>('combobox', { name: 'Places (optional)' })
}

function entries() {
  return within(screen.getByRole('list', { name: 'Chosen places' }))
    .queryAllByRole('listitem')
    .map((item) => within(item).getAllByRole('button')[0]!.textContent)
}

function announcement() {
  return screen.getAllByRole('status').findLast((region) => region.previousElementSibling?.tagName !== 'BUTTON')!.textContent
}

async function pickDay(label: string, dayOfMonth: string) {
  await userEvent.click(screen.getByLabelText(label))
  const grid = await screen.findByRole('grid', { name: label })
  await userEvent.click(within(grid).getByText(dayOfMonth))
}

async function editTwoPlaces() {
  server.use(getGetGatheringMockHandler(twoPlaces))
  const rendered = renderApp('/gatherings/1/edit')
  await screen.findByRole('combobox', { name: 'Places (optional)' })
  return rendered
}

function usedPlaces(...places: string[]) {
  const past = places.map((place, index): ListedGathering => ({ gathering: { ...twoPlaces, id: 30 + index, places: [place] }, counts: pendingInvitations(0) }))
  server.use(getListGatheringsMockHandler({ upcoming: [], past, projects: [] }))
}

async function newGathering() {
  renderApp('/gatherings/new')
  await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 2, 10, 12))
  signedIn()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('field of the places', () => {
  it('shows each place as an entry with an empty input and the hint', async () => {
    const { container } = await editTwoPlaces()
    expect(entries()).toEqual(['Köln', 'Düsseldorf'])
    expect(screen.getByRole('button', { name: 'Change Köln' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Düsseldorf' })).toBeTruthy()
    expect(input().value).toBe('')
    expect(input().getAttribute('aria-required')).toBeNull()
    const described = input().getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(['Separate several places with a comma or Enter.', 'Backspace in the empty field opens the last place for changes.'])
    expect(screen.getByRole('group', { name: 'Places (optional)' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('ends a place with a comma and announces it', async () => {
    await newGathering()
    await userEvent.type(input(), 'Köln,')
    expect(entries()).toEqual(['Köln'])
    expect(input().value).toBe('')
    await waitFor(() => expect(announcement()).toBe('Köln added.'))
  })

  it('turns pasted text into one entry per part', async () => {
    await newGathering()
    await userEvent.click(input())
    await userEvent.paste('Köln, Düsseldorf,, Halle (Saale), köln')
    expect(entries()).toEqual(['Köln', 'Düsseldorf', 'Halle (Saale)'])
    expect(screen.queryByText(/is already in the list/)).toBeNull()
  })

  it.each(['Save', 'Save & add another'])('keeps typed text as the last place on %s', async (button) => {
    const sent: GatheringInput[] = []
    server.use(
      http.post('*/api/gatherings', async ({ request }) => {
        sent.push((await request.json()) as GatheringInput)
        return HttpResponse.json({ errors: [{ field: 'title', code: 'invalid' }] }, { status: 422 })
      }),
    )
    await newGathering()
    await userEvent.type(input(), 'Halle')
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: button }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.places.at(-1)).toBe('Halle')
  })

  it('does not save on Enter with typed text', async () => {
    const sent = storing()
    await newGathering()
    await userEvent.type(input(), 'Köln,Düsseldorf,Halle{Enter}')
    expect(entries()).toEqual(['Köln', 'Düsseldorf', 'Halle'])
    expect(sent).toEqual([])
  })

  it('opens the last place with Backspace', async () => {
    await editTwoPlaces()
    await userEvent.type(input(), '{Backspace}')
    expect(entries()).toEqual(['Köln'])
    expect(input().value).toBe('Düsseldorf')
    await waitFor(() => expect(announcement()).toBe('Düsseldorf opened for changes.'))
  })

  it('returns a changed place to its position', async () => {
    await editTwoPlaces()
    await userEvent.click(screen.getByRole('button', { name: 'Change Köln' }))
    expect(document.activeElement).toBe(input())
    await userEvent.clear(input())
    await userEvent.type(input(), 'Bonn{Enter}')
    expect(entries()).toEqual(['Bonn', 'Düsseldorf'])
  })

  it('opens the clicked place after committing typed text before it', async () => {
    server.use(getGetGatheringMockHandler({ ...twoPlaces, places: ['Köln', 'Bonn', 'Halle'] }))
    renderApp('/gatherings/1/edit')
    await screen.findByRole('combobox', { name: 'Places (optional)' })
    await userEvent.click(screen.getByRole('button', { name: 'Change Köln' }))
    await userEvent.clear(input())
    await userEvent.type(input(), 'Berlin')
    await userEvent.click(screen.getByRole('button', { name: 'Change Halle' }))
    expect(entries()).toEqual(['Berlin', 'Bonn'])
    expect(input().value).toBe('Halle')
  })

  it('moves the focus to the next remove button after a removal by keyboard', async () => {
    await editTwoPlaces()
    screen.getByRole('button', { name: 'Remove Köln' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(entries()).toEqual(['Düsseldorf'])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Düsseldorf' }))
    await waitFor(() => expect(announcement()).toBe('Köln removed.'))
  })

  it('moves the focus to the field after the last entry went by pointer', async () => {
    await editTwoPlaces()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Köln' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Düsseldorf' }))
    expect(entries()).toEqual([])
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Places (optional)' }))
  })

  it('keeps a duplicate typed and names it until the next key', async () => {
    await editTwoPlaces()
    await userEvent.type(input(), 'köln{Enter}')
    expect(entries()).toEqual(['Köln', 'Düsseldorf'])
    expect(input().value).toBe('köln')
    const line = screen.getByText('köln is already in the list.', { selector: 'p:not([role])' })
    expect(line.className).toContain('text-muted-foreground')
    await userEvent.type(input(), 'x')
    expect(screen.queryByText('köln is already in the list.', { selector: 'p:not([role])' })).toBeNull()
  })

  it('saves a new gathering without a place', async () => {
    const sent = storing()
    await newGathering()
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(sent.map(({ places }) => places)).toEqual([[]])
    expect(input().getAttribute('aria-invalid')).toBeNull()
  })

  it('saves a stored gathering that loses its last place', async () => {
    const sent = storing()
    server.use(getListInvitationsMockHandler([]), getListMembersMockHandler([]), getOverviewMockHandler(emptyOverview))
    const { router } = await editTwoPlaces()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Köln' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Düsseldorf' }))
    server.use(getGetGatheringMockHandler({ ...twoPlaces, places: [] }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/gatherings/1')
    expect(sent.map(({ places }) => places)).toEqual([[]])
  })

  it('keeps the places after save and add another', async () => {
    storing()
    await newGathering()
    await userEvent.type(input(), 'Köln,Düsseldorf,')
    await pickDay('First day', '12')
    await pickDay('Last day', '14')
    await userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))
    await screen.findByRole('link', { name: 'Rehearsal weekend' })
    expect(entries()).toEqual(['Köln', 'Düsseldorf'])
  })
})

describe('suggestions of the field of the places', () => {
  it('turn a clicked place into the only entry with its announcement and keep the focus in the empty input', async () => {
    usedPlaces('Wernigerode')
    await newGathering()
    await userEvent.type(input(), 'wer')
    await userEvent.click(await screen.findByRole('option', { name: 'Wernigerode' }))
    expect(entries()).toEqual(['Wernigerode'])
    expect(input().value).toBe('')
    expect(document.activeElement).toBe(input())
    expect(screen.queryByRole('listbox')).toBeNull()
    await waitFor(() => expect(announcement()).toBe('Wernigerode added.'))
  })

  it('keep the position of a changed place', async () => {
    usedPlaces('Bonn')
    await editTwoPlaces()
    await userEvent.click(screen.getByRole('button', { name: 'Change Köln' }))
    await userEvent.clear(input())
    await userEvent.type(input(), 'bo')
    await screen.findByRole('option', { name: 'Bonn' })
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(entries()).toEqual(['Bonn', 'Düsseldorf'])
  })

  it('leave the typed text as the entry on Enter without a mark', async () => {
    usedPlaces('Halle')
    await newGathering()
    await userEvent.type(input(), 'Hal')
    await screen.findByRole('option', { name: 'Halle' })
    await userEvent.keyboard('{Enter}')
    expect(entries()).toEqual(['Hal'])
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('leave a held Enter that chose one without a save', async () => {
    const sent = storing()
    server.use(getGetGatheringMockHandler(twoPlaces))
    usedPlaces('Halle')
    await newGathering()
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.type(input(), 'Hal')
    await screen.findByRole('option', { name: 'Halle' })
    await userEvent.keyboard('{ArrowDown}{Enter>3/}')
    expect(entries()).toEqual(['Halle'])
    await userEvent.type(input(), 'Bonn')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent.map(({ places }) => places)).toEqual([['Halle', 'Bonn']]))
  })

  it('leave the typed text as the entry on Tab with a mark', async () => {
    usedPlaces('Wernigerode')
    await newGathering()
    await userEvent.type(input(), 'wer')
    await screen.findByRole('option', { name: 'Wernigerode' })
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { selected: true }).textContent).toBe('Wernigerode')
    await userEvent.tab()
    expect(entries()).toEqual(['wer'])
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).not.toBe(input())
    expect(document.activeElement).not.toBe(document.body)
  })

  it('stay closed for an entry opened for changes until the text changes', async () => {
    usedPlaces('Düsseldorf')
    await editTwoPlaces()
    await userEvent.type(input(), 'd')
    expect(screen.queryByRole('listbox')).toBeNull()
    await userEvent.type(input(), '{Backspace}{Backspace}')
    expect(input().value).toBe('Düsseldorf')
    expect(screen.queryByRole('listbox')).toBeNull()
    await userEvent.type(input(), '{Backspace}')
    expect(await screen.findByRole('option', { name: 'Düsseldorf' })).toBeTruthy()
  })

  it('leave out a place that only the edited gathering has', async () => {
    const past = [twoPlaces, { ...twoPlaces, id: 30, places: ['Dresden'] }].map((gathering): ListedGathering => ({ gathering, counts: pendingInvitations(0) }))
    server.use(getListGatheringsMockHandler({ upcoming: [], past, projects: [] }))
    await editTwoPlaces()
    await userEvent.click(screen.getByRole('button', { name: 'Change Düsseldorf' }))
    await userEvent.clear(input())
    await userEvent.type(input(), 'd')
    await screen.findByRole('option', { name: 'Dresden' })
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Dresden'])
  })

  it('leave the text and the focus on Escape and open again with the next character', async () => {
    usedPlaces('Wernigerode')
    await newGathering()
    await userEvent.type(input(), 'wer')
    await screen.findByRole('option', { name: 'Wernigerode' })
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(input().value).toBe('wer')
    expect(document.activeElement).toBe(input())
    await userEvent.keyboard('n')
    expect(screen.getByRole('option', { name: 'Wernigerode' })).toBeTruthy()
  })
})

describe('errors of the field of the places', () => {
  it('names a refusal of the server and moves the focus to the input', async () => {
    server.use(http.post('*/api/gatherings', () => HttpResponse.json({ errors: [{ field: 'places', code: 'duplicate' }] }, { status: 422 })))
    const { container } = renderApp('/gatherings/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Rehearsal weekend')
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(input().getAttribute('aria-invalid')).toBe('true'))
    expect(document.activeElement).toBe(input())
    expect(screen.getByText('Each place may appear only once.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('marks the places with the error edge when the server refuses them as invalid', async () => {
    server.use(
      getGetGatheringMockHandler(twoPlaces),
      http.put('*/api/gatherings/1', () => HttpResponse.json({ errors: [{ field: 'places', code: 'invalid' }] }, { status: 422 })),
    )
    renderApp('/gatherings/1/edit')
    await screen.findByRole('combobox', { name: 'Places (optional)' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This value is not valid.')).toBeTruthy()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(input().closest('[class*="has-aria-invalid:border-destructive"]')).toBeTruthy()
  })

  it('keeps a stored place with a comma and tells how to split it', async () => {
    server.use(
      getGetGatheringMockHandler({ ...twoPlaces, places: ['Music academy, Springfield'] }),
      http.put('*/api/gatherings/1', () => HttpResponse.json({ errors: [{ field: 'places', code: 'comma' }] }, { status: 422 })),
    )
    renderApp('/gatherings/1/edit')
    await screen.findByRole('combobox', { name: 'Places (optional)' })
    expect(entries()).toEqual(['Music academy, Springfield'])
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('A place holds no comma. Open it and separate the places with Enter.')).toBeTruthy()
    expect(entries()).toEqual(['Music academy, Springfield'])
  })
})

