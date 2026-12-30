// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { getListGatheringsQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListProjectsMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, GatheringList } from '@/api/generated/model'
import { resultRendered } from '@/lib/resultRendered'
import { recordAlerts, renderApp, violations } from '@/testing/app'
import { chooseToday } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { stopClock } from '@/testing/stoppedClock'
import { TitleInput } from './-components/TitleInput'
import type { UsedValue } from './-components/suggestions'

const server = setupApiServer(...notFoundAheadOfGathering)

const stored: Gathering = {
  id: 1,
  title: 'Regular rehearsal',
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

function listOf(...titles: string[]): GatheringList {
  return { upcoming: [], past: titles.map((title, index) => ({ gathering: { ...stored, id: 30 + index, title }, counts: pendingInvitations(0) })), projects: [] }
}

function storing() {
  const titles: string[] = []
  server.use(
    http.post('*/api/gatherings', async ({ request }) => {
      const input = (await request.json()) as GatheringInput
      titles.push(input.title)
      return HttpResponse.json({ ...stored, ...input }, { status: 201 })
    }),
    getGetGatheringMockHandler(stored),
  )
  return titles
}

const titleWith = (used: UsedValue[]) => <TitleInput id="title" value="reh" used={used} onChange={() => {}} onBlur={() => {}} />
const title = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Title' })
const options = () => screen.queryAllByRole('option').map((option) => option.textContent)
const marked = () => screen.queryByRole('option', { selected: true })?.textContent

async function openNew() {
  const rendered = renderApp('/gatherings/new')
  await screen.findByRole('combobox', { name: 'Title' })
  return rendered
}

async function typeTitle(typed: string) {
  await userEvent.type(title(), typed)
  await screen.findByRole('listbox', { name: 'Title' })
}

async function chooseDays() {
  await chooseToday('First day')
  await chooseToday('Last day')
}

const saveAndAddAnother = () => userEvent.click(screen.getByRole('button', { name: 'Save & add another' }))

beforeEach(() => {
  localStorage.clear()
  server.use(
    getLegalLinksMockHandler({}),
    getListProjectsMockHandler([]),
    getGetGatheringCountsMockHandler(pendingInvitations(0)),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListGatheringsMockHandler(listOf('Rehearsal weekend', 'Rehearsal', 'Regular rehearsal')),
  )
})

describe('suggestions for the title', () => {
  it('show on typing and neither on focus nor for spaces nor after "Save & add another"', async () => {
    storing()
    await openNew()
    await userEvent.click(title())
    await userEvent.keyboard(' ')
    expect(options()).toEqual([])
    await typeTitle('reh')
    await userEvent.keyboard('{Escape}')
    await chooseDays()
    await saveAndAddAnother()
    await waitFor(() => expect(document.activeElement).toBe(title()))
    expect(options()).toEqual([])
    await typeTitle('w')
  })

  it('take a title with the arrow keys and Enter without a save', async () => {
    const saved = storing()
    await openNew()
    await chooseDays()
    await typeTitle('reh')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(title().value).toBe('Rehearsal')
    expect(document.activeElement).toBe(title())
    expect(options()).toEqual([])
    expect(saved).toEqual([])
  })

  it('wrap the mark in both directions and lose it on typing', async () => {
    await openNew()
    await typeTitle('reh')
    expect(options()).toEqual(['Rehearsal', 'Rehearsal weekend', 'Regular rehearsal'])
    expect(marked()).toBeUndefined()
    await userEvent.keyboard('{ArrowUp}')
    expect(marked()).toBe('Regular rehearsal')
    await userEvent.keyboard('{ArrowDown}')
    expect(marked()).toBe('Rehearsal')
    await userEvent.keyboard('{ArrowUp}')
    expect(marked()).toBe('Regular rehearsal')
    expect(title().value).toBe('reh')
    await userEvent.keyboard('e')
    expect(marked()).toBeUndefined()
  })

  it('leave the typed title to Enter without a mark, also under a resting pointer', async () => {
    const saved = storing()
    await openNew()
    await chooseDays()
    await typeTitle('Reh')
    await userEvent.hover(screen.getByRole('option', { name: 'Rehearsal' }))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(saved).toEqual(['Reh']))
  })

  it('leave a held Enter that chose one without a save', async () => {
    const saved = storing()
    await openNew()
    await chooseDays()
    await typeTitle('reh')
    await userEvent.keyboard('{ArrowDown}{Enter>3/}')
    expect(title().value).toBe('Rehearsal')
    await saveAndAddAnother()
    await waitFor(() => expect(saved).toEqual(['Rehearsal']))
  })

  it('stay closed when they arrive during a save', async () => {
    const list = heldRequest('*/api/gatherings')
    const save = heldRequest('*/api/gatherings', 'post')
    server.use(list.handler, save.handler)
    const { queryClient } = await openNew()
    await chooseDays()
    await userEvent.type(title(), 'reh{Enter}')
    await save.asked()
    list.answer(HttpResponse.json(listOf('Rehearsal')))
    await waitFor(() => expect(queryClient.getQueryState(getListGatheringsQueryKey())?.status).toBe('success'))
    await act(resultRendered)
    expect(options()).toEqual([])
    save.answer(new HttpResponse(null, { status: 500 }))
  })

  it.each(['{Enter}', '{Escape}'])('stay closed when they arrive after %s', async (key) => {
    const { rerender } = render(titleWith([]))
    await userEvent.type(screen.getByRole('combobox'), 'e')
    await userEvent.keyboard(key)
    rerender(titleWith([{ value: 'Rehearsal', count: 1 }]))
    expect(options()).toEqual([])
    await userEvent.keyboard('e')
    expect(options()).toEqual(['Rehearsal'])
  })

  it('close when a save is refused and leave the focus on the refused field', async () => {
    await openNew()
    await typeTitle('Reh')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('First day')))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('remove the error of a refused empty title when one is chosen', async () => {
    await openNew()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(title().getAttribute('aria-invalid')).toBe('true'))
    await typeTitle('reh')
    await userEvent.click(screen.getByRole('option', { name: 'Rehearsal' }))
    expect(title().value).toBe('Rehearsal')
    await waitFor(() => expect(title().getAttribute('aria-invalid')).toBeNull())
  })

  it('leave text and focus on Escape', async () => {
    await openNew()
    await typeTitle('reh')
    await userEvent.keyboard('{ArrowDown}{Escape}')
    expect(options()).toEqual([])
    expect(title().value).toBe('reh')
    expect(document.activeElement).toBe(title())
  })

  it('name the marked one as active descendant only while the list is open', async () => {
    const { container } = await openNew()
    const relations = () => ['aria-expanded', 'aria-controls', 'aria-activedescendant'].map((name) => title().getAttribute(name))
    expect(relations()).toEqual(['false', null, null])
    await typeTitle('reg')
    expect(relations()).toEqual(['true', screen.getByRole('listbox', { name: 'Title' }).id, null])
    await userEvent.keyboard('{ArrowDown}')
    expect(title().getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Regular rehearsal', selected: true }).id)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(await violations(screen.getByRole('listbox'))).toEqual([])
    await userEvent.keyboard('{Escape}')
    expect(relations()).toEqual(['false', null, null])
  })
})

describe('list of gatherings behind the suggestions', () => {
  it('leaves the form without a skeleton and ready to fill while its first answer is missing', async () => {
    const list = heldRequest('*/api/gatherings')
    server.use(list.handler)
    const clock = stopClock()
    renderApp('/gatherings/new')
    await list.asked()
    await clock.pass(1030)
    expect(document.querySelector('[data-slot="skeleton-frame"]')).toBeNull()
    await userEvent.type(title(), 'reh')
    const places = screen.getByRole<HTMLInputElement>('combobox', { name: 'Places (optional)' })
    await userEvent.type(places, 'Halle')
    expect([title().value, places.value]).toEqual(['reh', 'Halle'])
    list.answer(HttpResponse.json(listOf()))
  })

  it('does not hold a save while it loads again and keeps its suggestions', async () => {
    storing()
    await openNew()
    await typeTitle('reh')
    await chooseDays()
    const list = heldRequest('*/api/gatherings')
    server.use(list.handler)
    await saveAndAddAnother()
    await list.asked()
    await waitFor(() => expect(document.activeElement).toBe(title()))
    expect(await screen.findByRole('link', { name: 'reh' })).toBeTruthy()
    await userEvent.clear(title())
    await typeTitle('reh')
    list.answer(HttpResponse.json(listOf()))
  })

  it('loads again when a save overtakes its first request', async () => {
    const list = heldRequest('*/api/gatherings')
    server.use(list.handler)
    storing()
    const { queryClient } = await openNew()
    await list.asked()
    server.use(getListGatheringsMockHandler(listOf('Winter party')))
    await userEvent.type(title(), 'Winter party')
    await chooseDays()
    await saveAndAddAnother()
    await screen.findByRole('link', { name: 'Winter party' })
    list.answer(HttpResponse.json(listOf()))
    await waitFor(() => expect(queryClient.getQueryState(getListGatheringsQueryKey())?.status).toBe('success'))
    await act(resultRendered)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await act(resultRendered)
    await userEvent.clear(title())
    await userEvent.type(title(), 'win')
    expect(options()).toEqual(['Winter party'])
  })

  it('leaves the form without a failure and able to save when it fails', async () => {
    const saved = storing()
    server.use(http.get('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    const alerts = recordAlerts()
    await openNew()
    await userEvent.type(title(), 'reh')
    await chooseDays()
    await saveAndAddAnother()
    await waitFor(() => expect(saved).toEqual(['reh']))
    expect(options()).toEqual([])
    expect([...alerts]).toEqual([])
  })

  it('shows no warning about the last state when it fails to load again', async () => {
    const { queryClient } = await openNew()
    await typeTitle('reh')
    server.use(http.get('*/api/gatherings', () => new HttpResponse(null, { status: 500 })))
    const alerts = recordAlerts()
    await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
    expect(queryClient.getQueryState(getListGatheringsQueryKey())?.status).toBe('error')
    expect(options()).not.toEqual([])
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    expect([...alerts]).toEqual([])
  })
})
