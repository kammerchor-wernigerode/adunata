// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { QueryKey } from '@tanstack/react-query'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getGetGatheringQueryKey, getGetProjectQueryKey, getListLineUpQueryKey, getListMembersQueryKey, getListSectionsQueryKey, getOverviewQueryKey } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler } from '@/api/generated/api.msw'
import type { Member, Section } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { gone, notAcceptedInForm, refusal, withoutReason } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, focusedHeading, openQuestion, pressWithFocusOnBody, renderApp, statusRegions, violations } from '@/testing/app'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { isLocked, labelOf, reduceMotion, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }

const choir = (): Section[] => [
  { id: 1, name: 'Soprano' },
  { id: 2, name: 'Alto' },
  { id: 3, name: 'Tenor' },
  { id: 4, name: 'Bass' },
]

/** The given number of members of a section, the first of them inactive when asked for. */
function membersOf(sectionId: number | undefined, count: number, inactive = false): Member[] {
  return Array.from({ length: count }, (_, index) => ({
    ...ada,
    id: 1000 * (sectionId ?? 0) + index + 2,
    lastName: `Member ${sectionId ?? 'none'} ${index}`,
    mail: `m${sectionId ?? 0}-${index}@example.org`,
    active: !(inactive && index === 0),
    sectionId,
  }))
}

/** Serves the sections and members like the server does and records every request that changes them. Ada has a section unless the test gives other members. */
function signedIn(initial: Section[] = choir(), initialMembers: Member[] = [{ ...ada, sectionId: 1 }]) {
  let sections = [...initial]
  const members = initialMembers.map((member) => ({ ...member }))
  const requests: string[] = []
  type Change = { name: string; memberIds?: number[]; removedMemberIds?: number[] }
  function assign(sectionId: number, { memberIds = [], removedMemberIds = [] }: Change) {
    for (const member of members) {
      if (memberIds.includes(member.id) && !removedMemberIds.includes(member.id)) member.sectionId = sectionId
      else if (removedMemberIds.includes(member.id) && !memberIds.includes(member.id) && member.sectionId === sectionId) member.sectionId = null
    }
  }
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    http.get('*/api/members', () => HttpResponse.json(members)),
    http.get('*/api/organizers', () => HttpResponse.json([])),
    http.get('*/api/settings', () => HttpResponse.json({ settings: [], mailPasswordSet: false })),
    http.get('*/api/sections', () => HttpResponse.json(sections)),
    http.post('*/api/sections', async ({ request }) => {
      const change = (await request.json()) as Change
      const name = change.name
      const taken = sections.find((section) => section.name.toLowerCase() === name.trim().toLowerCase())
      if (taken) return HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: taken.name }] }, { status: 422 })
      const added = { id: 99, name: name.trim() }
      sections = [...sections, added]
      assign(added.id, change)
      requests.push(`add ${JSON.stringify(change)}`)
      return HttpResponse.json(added, { status: 201 })
    }),
    http.put('*/api/sections/:id', async ({ params, request }) => {
      const change = (await request.json()) as Change
      const id = Number(params.id)
      const taken = sections.find((section) => section.id !== id && section.name.toLowerCase() === change.name.trim().toLowerCase())
      if (taken) return HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: taken.name }] }, { status: 422 })
      sections = sections.map((section) => (section.id === id ? { id, name: change.name.trim() } : section))
      assign(id, change)
      requests.push(`change ${JSON.stringify(change)}`)
      return HttpResponse.json({ id, name: change.name.trim() })
    }),
    http.post('*/api/sections/:id/move', async ({ params, request }) => {
      const { direction } = (await request.json()) as { direction: 'up' | 'down' }
      const index = sections.findIndex((section) => String(section.id) === params.id)
      const other = direction === 'up' ? index - 1 : index + 1
      if (other >= 0 && other < sections.length) {
        sections = [...sections]
        ;[sections[index], sections[other]] = [sections[other]!, sections[index]!]
      }
      return HttpResponse.json(sections)
    }),
    http.delete('*/api/sections/:id', ({ params }) => {
      requests.push('delete')
      sections = sections.filter((section) => String(section.id) !== params.id)
      for (const member of members) if (String(member.sectionId) === params.id) member.sectionId = null
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

const projectAndGatheringKeys: QueryKey[] = [getGetProjectQueryKey(5), getListLineUpQueryKey(5), getGetGatheringQueryKey(7), getOverviewQueryKey(7)]

function counts(): string[] {
  return [...screen.getByRole('main').querySelectorAll('ul > li')].map((row) => labelOf(row.querySelector('a + span')!))
}

function names(): string[] {
  return within(screen.getByRole('main').querySelector('ul')!)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

function moveStatus(): HTMLElement {
  return statusRegions().find((region) => region.classList.contains('sr-only'))!
}

describe('list of sections', () => {
  it('opens from the page behind the settings entry of the sidebar, which is current on every page of the settings', async () => {
    wideContainers()
    signedIn()
    const { router } = renderApp('/members')
    const navigation = await screen.findByRole('navigation', { name: 'Main navigation' })
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent)).toEqual(['Gatherings', 'Members', 'Settings'])
    await userEvent.click(within(navigation).getByRole('link', { name: 'Settings' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'))
    await userEvent.click(await within(screen.getByRole('main')).findByRole('link', { name: 'Sections' }))
    await screen.findByRole('link', { name: 'Alto' })
    expect(router.state.location.pathname).toBe('/settings/sections')
    expect(screen.queryByRole('link', { name: 'All settings' })).toBeNull()
    expect(screen.getByRole('main').textContent).not.toMatch(/was (saved|deleted)/)
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    for (const page of ['/settings', '/settings/ensemble', '/settings/sections', '/settings/sections/new', '/settings/sections/2']) {
      await act(() => router.navigate({ to: page }))
      expect(within(navigation).getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBe('page')
    }
    expect(deutsch('nav-settings')).toBe('Einstellungen')
  })

  it('shows the sections in order with heading, hint, page action and move buttons', async () => {
    signedIn()
    const { container } = renderApp('/settings/sections')
    await screen.findByRole('link', { name: 'Alto' })
    expect(screen.getByRole('heading', { level: 1, name: 'Sections' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add section' })).toBeTruthy()
    expect(screen.getByText('This order applies wherever Adunata shows sections.').className).toContain('text-muted-foreground')
    expect(names()).toEqual(['Soprano', 'Alto', 'Tenor', 'Bass'])
    const disabled = screen.getAllByRole('button', { name: / (up|down)$/ }).filter((button) => button.matches(':disabled'))
    expect(disabled.map((button) => button.getAttribute('aria-label'))).toEqual(['Move Soprano up', 'Move Bass down'])
    expect(screen.getByRole('button', { name: 'Move Alto up' }).getAttribute('data-variant')).toBe('ghost')
    expect(await violations(container)).toEqual([])
    expect(deutsch('sections-title')).toBe('Register')
    expect(deutsch('sections-add')).toBe('Register hinzufügen')
    expect(deutsch('sections-hint')).toBe('Die Reihenfolge gilt überall, wo Adunata Register zeigt.')
    expect(deutsch('sections-move-up', { name: 'Alto' })).toBe('Alto nach oben')
    expect(deutsch('sections-move-down', { name: 'Alto' })).toBe('Alto nach unten')
  })

  it('moves a section to the top and keeps the focus in its row', async () => {
    signedIn()
    renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Move Alto up' }))
    await waitFor(() => expect(names()).toEqual(['Alto', 'Soprano', 'Tenor', 'Bass']))
    expect(moveStatus().textContent).toBe('Alto is now in place 1 of 4.')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Alto down' })))
    expect(deutsch('sections-moved', { name: 'Alto', place: 1, total: 4 })).toBe('Alto steht jetzt an Stelle 1 von 4.')
  })

  it('moves a section within the list and keeps the focus on the pressed button', async () => {
    signedIn()
    renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Move Alto down' }))
    await waitFor(() => expect(names()).toEqual(['Soprano', 'Tenor', 'Alto', 'Bass']))
    expect(moveStatus().textContent).toBe('Alto is now in place 3 of 4.')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Alto down' })))
  })

  it('keeps the order of the server and names a failed move', async () => {
    signedIn()
    server.use(http.post('*/api/sections/:id/move', () => new HttpResponse(null, { status: 500 })))
    renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Move Alto up' }))
    const alert = await screen.findByText('Adunata did not answer. Try again in a moment.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(names()).toEqual(['Soprano', 'Alto', 'Tenor', 'Bass'])
  })

  it('shows the number of members per row, inactive members included', async () => {
    signedIn(choir(), [...membersOf(1, 23), ...membersOf(2, 1), ...membersOf(4, 2, true)])
    const { container } = renderApp('/settings/sections')
    await screen.findByRole('link', { name: 'Alto' })
    expect(counts()).toEqual(['23 members', 'One member', 'No member', '2 members'])
    expect(screen.getByText('23 members').closest('li > span')!.className).toContain('text-muted-foreground')
    expect(await violations(container)).toEqual([])
    expect([23, 1, 0, 2].map((count) => deutsch('sections-member-count', { count }))).toEqual(['23 Mitglieder', 'Ein Mitglied', 'Kein Mitglied', '2 Mitglieder'])
  })

  it('keeps the numbers after a move', async () => {
    signedIn(choir(), [...membersOf(1, 23), ...membersOf(2, 1)])
    renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Move Alto up' }))
    await waitFor(() => expect(names()).toEqual(['Alto', 'Soprano', 'Tenor', 'Bass']))
    expect(counts()).toEqual(['One member', '23 members', 'No member', 'No member'])
  })

  it('names the members without a section below the list and links to them', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(undefined, 8, true)])
    const { container } = renderApp('/settings/sections')
    const line = await screen.findByText('8 members have no section.', { exact: false })
    const link = within(line).getByRole('link', { name: 'Show these' })
    expect(link.getAttribute('href')).toBe('/members?sections=none')
    expect(line.closest('ul')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('sections-unassigned', { count: 8 })).toBe('8 Mitglieder haben kein Register.')
    expect(deutsch('sections-unassigned-show')).toBe('Diese anzeigen')
  })

  it('names one member without a section', async () => {
    signedIn(choir(), [{ ...ada, sectionId: null }])
    renderApp('/settings/sections')
    expect(await screen.findByText('One member has no section.', { exact: false })).toBeTruthy()
    expect(deutsch('sections-unassigned', { count: 1 })).toBe('Ein Mitglied hat kein Register.')
  })

  it('opens the member list with the chip "No section" from the line', async () => {
    signedIn(choir(), [...membersOf(1, 1), { ...ada, sectionId: null }])
    const { router } = renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('link', { name: 'Show these' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    const chip = await screen.findByRole('button', { name: /^No section/ })
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ada Member 1 0' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toBeTruthy()
  })

  it('shows no line while every member has a section', async () => {
    signedIn()
    renderApp('/settings/sections')
    await screen.findByRole('link', { name: 'Alto' })
    expect(screen.queryByRole('link', { name: 'Show these' })).toBeNull()
  })

  it('shows the list as failed when the members do not load', async () => {
    signedIn()
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    renderApp('/settings/sections')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.getByRole('main').querySelector('ul')).toBeNull()
    expect(screen.getByRole('link', { name: 'Add section' })).toBeTruthy()
  })

  it('loads the sections and the members again from the alert', async () => {
    signedIn(choir(), [...membersOf(2, 22)])
    server.use(
      http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }),
      http.get('*/api/organizers', () => HttpResponse.json([])),
      http.get('*/api/sections', () => new HttpResponse(null, { status: 500 }), { once: true }),
    )
    renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(names()).toEqual(['Soprano', 'Alto', 'Tenor', 'Bass']))
    expect(counts()).toEqual(['No member', '22 members', 'No member', 'No member'])
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    await waitFor(() => expect(focusedHeading()).toBe('H1 Sections'))
  })

  it('invites to add the first section while the members do not load', async () => {
    signedIn([])
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    renderApp('/settings/sections')
    expect(await screen.findByRole('heading', { level: 2, name: 'No sections yet' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('invites to add the first section without a page action', async () => {
    signedIn([], [{ ...ada, sectionId: null }])
    const { container } = renderApp('/settings/sections')
    expect(await screen.findByRole('heading', { level: 2, name: 'No sections yet' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Show these' })).toBeNull()
    expect(screen.getByText('Add a section for each voice or instrument, such as soprano or violin.')).toBeTruthy()
    expect(screen.getByText('The overview of a gathering then shows how each section is staffed.')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: 'Add section' })).toHaveLength(1)
    expect(screen.getByRole('main').querySelector('ul')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('sections-empty-title')).toBe('Noch keine Register')
    expect(deutsch('sections-empty-text')).toBe('Lege für jede Stimme oder jedes Instrument ein Register an, etwa Sopran oder Violine.')
    expect(deutsch('sections-empty-staffing')).toBe('Die Übersicht eines Treffens zeigt dann, wie jedes Register besetzt ist.')
  })
})

describe('form of a section', () => {
  it('saves a new section and confirms it on the list', async () => {
    signedIn()
    const { router, container } = renderApp('/settings/sections/new')
    expect(await screen.findByRole('heading', { level: 1, name: 'Add section' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    await userEvent.type(screen.getByLabelText('Name'), 'Mezzo')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    const alert = await screen.findByText('Mezzo was saved.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/settings/sections')
    expect(names().at(-1)).toBe('Mezzo')
    expect(deutsch('sections-saved', { name: 'Alto' })).toBe('Alto ist gespeichert.')
  })

  it('refuses a taken name at the field', async () => {
    signedIn()
    renderApp('/settings/sections/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'alto')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText('A section named Alto already exists. Choose another name.')).toBeTruthy()
    expect(deutsch('error-section-taken', { conflict: 'Alto' })).toBe('Ein Register mit dem Namen Alto gibt es schon. Wähle einen anderen Namen.')
  })

  it('says that a refused name is not valid', async () => {
    signedIn()
    server.use(http.post('*/api/sections', () => HttpResponse.json({ errors: [{ field: 'name', code: 'invalid' }] }, { status: 422 })))
    renderApp('/settings/sections/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Mezzo')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText('This value is not valid.')).toBeTruthy()
    expect(deutsch('error-invalid')).toBe('Dieser Wert ist ungültig.')
  })

  it('returns the focus to "Save" after a failed save', async () => {
    signedIn()
    server.use(http.post('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    renderApp('/settings/sections/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Alto')
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('returns to the list on cancel without adding a section', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual([])
  })

  it('keeps the form in the history after a save', async () => {
    signedIn()
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/settings/sections', '/settings/sections/2'], initialIndex: 1 }))
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections/2'))
  })

  it('names the section in the heading of its form', async () => {
    signedIn()
    renderApp('/settings/sections/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Alto' })).toBeTruthy()
    expect(deutsch('section-edit-title', { name: 'Alto' })).toBe('Alto bearbeiten')
  })
})

describe('deletion of a section', () => {
  it('leaves the form out of the history, so "Back" opens the list of sections before it', async () => {
    signedIn()
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/settings/sections', '/settings/sections/2'], initialIndex: 2 }))
    await screen.findByText(/^Alto has no member/)
    await confirmQuestion('Delete section')
    await screen.findByText(/^Alto was deleted/)
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.state.deleted).toBeUndefined())
    expect(router.state.location.pathname).toBe('/settings/sections')
    expect(screen.queryByRole('heading', { level: 1, name: 'Edit Alto' })).toBeNull()
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('names the members of the section below the heading', async () => {
    signedIn(choir(), membersOf(2, 22, true))
    const { container } = renderApp('/settings/sections/2')
    const text = await screen.findByText('Alto has 22 members. They have no section afterwards. Their invitations and responses stay.')
    expect(text.closest('section')?.querySelector('h2')?.textContent).toBe('Delete section')
    expect(await violations(container)).toEqual([])
    expect(deutsch('section-delete-consequence', { name: 'Alto', count: 22 })).toBe(
      'Alto hat 22 Mitglieder. Sie stehen danach ohne Register da. Ihre Einladungen und Rückmeldungen bleiben.',
    )
  })

  it('names one member and no member of the section', async () => {
    signedIn(choir(), [...membersOf(2, 1), ...membersOf(1, 3)])
    const { router } = renderApp('/settings/sections/2')
    expect(await screen.findByText('Alto has one member. That member has no section afterwards. Its invitations and responses stay.')).toBeTruthy()
    await act(() => router.navigate({ to: '/settings/sections/$sectionId', params: { sectionId: '3' } }))
    expect(await screen.findByText('Tenor has no member.')).toBeTruthy()
    expect(deutsch('section-delete-consequence', { name: 'Alto', count: 1 })).toBe(
      'Alto hat ein Mitglied. Es steht danach ohne Register da. Seine Einladungen und Rückmeldungen bleiben.',
    )
    expect(deutsch('section-delete-consequence', { name: 'Alto', count: 0 })).toBe('Alto hat kein Mitglied.')
  })

  it('disables the deletion while the members do not load', async () => {
    signedIn()
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    renderApp('/settings/sections/2')
    const deletion = (await screen.findByRole('heading', { level: 2, name: 'Delete section' })).closest('section')!
    expect(await within(deletion).findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(within(deletion).getByRole('button', { name: 'Delete section' }).matches(':disabled')).toBe(true)
  })

  it('moves the focus to its heading once "Try again" loads the members', async () => {
    signedIn(choir(), membersOf(2, 22))
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/settings/sections/2')
    const deletion = (await screen.findByRole('heading', { level: 2, name: 'Delete section' })).closest('section')!
    await userEvent.click(await within(deletion).findByRole('button', { name: 'Try again' }))
    expect(await within(deletion).findByText(/^Alto has 22 members/)).toBeTruthy()
    await waitFor(() => expect(focusedHeading()).toBe('H2 Delete section'))
  })

  it('names the former members in the alert and in the line below the list', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    await confirmQuestion('Delete section')
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    const alert = await screen.findByText('Alto was deleted. 22 members now have no section.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(await screen.findByText('22 members have no section.', { exact: false })).toBeTruthy()
    expect(deutsch('sections-deleted', { name: 'Alto', count: 22 })).toBe('Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register.')
  })

  it('deletes when the members fail to load behind the question and opens the list once', async () => {
    const requests = signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router, queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const entries = router.history.length
    const replaced = vi.spyOn(router.history, 'replace')
    const question = await openQuestion('Delete section')
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/members'] }))
    expect(within(question).getByText(/^Alto has 22 members/)).toBeTruthy()
    await userEvent.click(within(question).getByRole('button', { name: 'Delete section' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual(['delete'])
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
    expect(router.history.length).toBe(entries)
    expect(replaced).toHaveBeenCalledTimes(1)
  })

  it('leads from "Back" to "Try again" when the members failed to load behind the question', async () => {
    const requests = signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    await openQuestion('Delete section')
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await closeQuestion()
    const deletion = screen.getByRole('heading', { level: 2, name: 'Delete section' }).closest('section')!
    const retry = within(deletion).getByRole('button', { name: 'Try again' })
    await waitFor(() => expect(document.activeElement).toBe(retry))
    expect(within(deletion).queryByText(/^Alto has/)).toBeNull()
    expect(within(deletion).getByRole('button', { name: 'Delete section' }).matches(':disabled')).toBe(true)
    expect(requests).toEqual([])
    expect(deutsch('error-retry')).toBe('Erneut versuchen')
  })

  it('opens the list once with the alert while the members answer late after the deletion', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router, queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const entries = router.history.length
    const replaced = vi.spyOn(router.history, 'replace')
    const late: (() => void)[] = []
    const lateSections: (() => void)[] = []
    let answering = false
    let sectionsAnswering = false
    server.use(
      http.get('*/api/members', async () => {
        if (!answering) await new Promise<void>((resolve) => late.push(resolve))
      }),
      http.get('*/api/sections', async () => {
        if (!sectionsAnswering) await new Promise<void>((resolve) => lateSections.push(resolve))
      }),
    )
    await confirmQuestion('Delete section')
    await waitFor(() => expect(late.length).toBeGreaterThan(0))
    await waitFor(() => expect(lateSections.length).toBeGreaterThan(0))
    expect(screen.queryByText('Alto has no member.')).toBeNull()
    answering = true
    for (const answer of late) answer()
    await waitFor(() => {
      const cached = queryClient.getQueryData<{ data: Member[] }>(getListMembersQueryKey())?.data ?? []
      const sectionOf = new Map(cached.map((member) => [member.id, member.sectionId]))
      expect(membersOf(2, 22).map((member) => sectionOf.get(member.id))).toEqual(membersOf(2, 22).map(() => null))
    })
    expect(router.state.location.pathname).toBe('/settings/sections/2')
    expect(within(screen.getByRole('main', { hidden: true })).getByText(/^Alto has 22 members\./)).toBeTruthy()
    expect(screen.queryByText('Alto has no member.')).toBeNull()
    sectionsAnswering = true
    for (const answer of lateSections) answer()
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(router.state.location.state.deleted).toBe('Alto')
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
    expect(router.history.length).toBe(entries)
    expect(replaced).toHaveBeenCalledTimes(1)
  })

  it('opens the list once with the alert while the sections load again before the late members answer', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router, queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const entries = router.history.length
    const replaced = vi.spyOn(router.history, 'replace')
    const late: (() => void)[] = []
    let answering = false
    server.use(
      http.get('*/api/members', async () => {
        if (!answering) await new Promise<void>((resolve) => late.push(resolve))
      }),
    )
    await confirmQuestion('Delete section')
    await waitFor(() => expect(late.length).toBeGreaterThan(0))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/sections'] }))
    expect(JSON.stringify(queryClient.getQueryData(['/api/sections']))).not.toContain('Alto')
    expect(within(screen.getByRole('main', { hidden: true })).getByText(/^Alto has 22 members/)).toBeTruthy()
    expect(isLocked(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete section' }))).toBe(true)
    answering = true
    for (const answer of late) answer()
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
    expect(router.history.length).toBe(entries)
    expect(replaced).toHaveBeenCalledTimes(1)
  })

  it('keeps the section in the breadcrumbs until the list opens', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router, queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    await confirmQuestion('Delete section')
    await members.asked()
    await waitFor(() => expect(JSON.stringify(queryClient.getQueryData(getListSectionsQueryKey()))).not.toContain('Alto'))
    await act(resultRendered)
    expect(router.state.location.pathname).toBe('/settings/sections/2')
    expect(breadcrumbs({ hidden: true })).toEqual([
      ['Settings', '/settings'],
      ['Sections', '/settings/sections'],
      ['Alto', null],
    ])
    members.answer(HttpResponse.json(membersOf(1, 3)))
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
    expect(breadcrumbs()).toEqual([
      ['Settings', '/settings'],
      ['Sections', null],
    ])
  })

  it('opens the list once with the alert when the members fail to load after the deletion', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const entries = router.history.length
    const replaced = vi.spyOn(router.history, 'replace')
    const late: (() => void)[] = []
    let failed = false
    let answering = false
    server.use(
      http.get('*/api/members', async () => {
        if (!failed) {
          failed = true
          return HttpResponse.error()
        }
        if (!answering) await new Promise<void>((resolve) => late.push(resolve))
        return undefined
      }),
    )
    await confirmQuestion('Delete section')
    await waitFor(() => expect(late.length).toBeGreaterThan(0))
    expect(screen.queryByText('Alto has no member.')).toBeNull()
    answering = true
    for (const answer of late) answer()
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
    expect(router.history.length).toBe(entries)
    expect(replaced).toHaveBeenCalledTimes(1)
  })

  it('names the members the form knew when the section is already gone', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    server.use(http.delete('*/api/sections/:id', () => new HttpResponse(null, { status: 404 })))
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    await confirmQuestion('Delete section')
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
  })

  it('keeps the question open when the section disappears from the list behind it', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 22)])
    server.use(http.delete('*/api/sections/:id', () => new HttpResponse(null, { status: 404 })))
    const { queryClient } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    const question = await openQuestion('Delete section')
    server.use(http.get('*/api/sections', () => HttpResponse.json([{ id: 1, name: 'Soprano' }])))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/sections'] }))
    expect(screen.getByRole('alertdialog', { name: 'Delete Alto?' })).toBe(question)
    await userEvent.click(within(question).getByRole('button', { name: 'Delete section' }))
    expect(await screen.findByText('Alto was deleted. 22 members now have no section.')).toBeTruthy()
  })

  it('fills the form with the other section after a move between two forms with the question open', async () => {
    signedIn()
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/settings/sections/3', '/settings/sections/2'], initialIndex: 1 }))
    await screen.findByText(/^Alto has no member/)
    await openQuestion('Delete section')
    act(() => router.history.back())
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Tenor' })).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Tenor')
  })

  it('names one former member in the alert', async () => {
    signedIn(choir(), [...membersOf(1, 3), ...membersOf(2, 1)])
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has one member/)
    await confirmQuestion('Delete section')
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Alto was deleted. One member now has no section.')).toBeTruthy()
    expect(deutsch('sections-deleted', { name: 'Alto', count: 1 })).toBe('Alto ist gelöscht. Ein Mitglied hat jetzt kein Register.')
  })

  it('asks with the text about the members and sends nothing before the confirmation', async () => {
    const requests = signedIn(choir(), membersOf(2, 22))
    renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has 22 members/)
    await openQuestion('Delete section')
    expect(
      screen.getByRole('alertdialog', { name: 'Delete Alto?', description: 'Alto has 22 members. They have no section afterwards. Their invitations and responses stay.' }),
    ).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete section' })))
    expect(deutsch('section-delete-title', { name: 'Alto' })).toBe('Alto löschen?')
  })

  it('names a failed deletion in the question', async () => {
    signedIn()
    server.use(http.delete('*/api/sections/:id', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has no member/)
    await expectFailureInQuestion('Delete section')
    expect(router.state.location.pathname).toBe('/settings/sections/2')
  })

  it('deletes after the confirmation and reports it on the list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has no member/)
    await confirmQuestion('Delete section')
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual(['delete'])
    const alert = await screen.findByText('Alto was deleted.')
    expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement)
    expect(router.state.location.href).toBe('/settings/sections')
    await waitFor(() => expect(names()).toEqual(['Soprano', 'Tenor', 'Bass']))
    expect(deutsch('sections-deleted', { name: 'Alto', count: 0 })).toBe('Alto ist gelöscht.')
  })

  it('marks the cached projects and gatherings as stale after a deletion', async () => {
    signedIn()
    const { router, queryClient } = renderApp('/settings/sections/2')
    for (const queryKey of projectAndGatheringKeys) queryClient.setQueryData(queryKey, {})
    await confirmQuestion('Delete section')
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(projectAndGatheringKeys.map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated)).toEqual([true, true, true, true])
  })

  it('sends nothing when the organizer leaves the page with the question open', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/2')
    await screen.findByText(/^Alto has no member/)
    await openQuestion('Delete section')
    await act(() => router.navigate({ to: '/settings/sections' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(requests).toEqual([])
  })
})

function rosterMember(id: number, firstName: string, lastName: string, sectionId: number | null, active = true): Member {
  return {
    ...ada,
    id,
    firstName,
    lastName,
    mail: `${firstName.toLowerCase()}@example.org`,
    active,
    sectionId,
  }
}

/** Three members of Alto, two of Tenor and two without a section, the inactive Dora among them, in the order of the server. */
function roster(): Member[] {
  return [
    rosterMember(10, 'Anna', 'Alt', 2),
    rosterMember(11, 'Berta', 'Alt', 2),
    rosterMember(12, 'Clara', 'Alt', 2),
    rosterMember(20, 'Dora', 'Frei', null, false),
    rosterMember(21, 'Emil', 'Frei', null),
    rosterMember(30, 'Ben', 'Tenor', 3),
    rosterMember(31, 'Tim', 'Tenor', 3),
  ]
}

function membersField(): HTMLElement {
  return screen.getByRole('group', { name: 'Members' })
}

function rowNames(): string[] {
  return within(membersField())
    .getAllByRole('listitem')
    .map((row) => row.querySelector('label span span')!.textContent)
}

function checkbox(name: string): HTMLElement {
  return within(membersField()).getByRole('checkbox', { name: new RegExp(`^${name}`) })
}

function rowEnd(name: string): string {
  const row = checkbox(name).closest('li')!
  return row.querySelector('label > span:last-child:not(:first-child)')?.textContent ?? ''
}

function statusLine(): string {
  return within(membersField()).getByText(/selected/, { selector: 'p:not([role])' }).textContent
}

async function retryInForm() {
  const form = (await screen.findByLabelText('Name')).closest('form')!
  return within(form).findByRole('button', { name: 'Try again' })
}

async function openAlto() {
  const requests = signedIn(choir(), roster())
  const app = renderApp('/settings/sections/2')
  await screen.findByRole('group', { name: 'Members' })
  return { requests, ...app }
}

describe('list "Members" of a section', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('names every member with the members of the section ticked', async () => {
    const { container } = await openAlto()
    expect(within(membersField()).getByText('A member is in one section at most. Whoever gets a tick here leaves the section they had. Whoever loses the tick has no section.')).toBeTruthy()
    expect(rowNames()).toEqual(['Anna Alt', 'Berta Alt', 'Clara Alt', 'Dora Frei', 'Emil Frei', 'Ben Tenor', 'Tim Tenor'])
    const ticked = within(membersField())
      .getAllByRole('checkbox')
      .filter((box) => box.getAttribute('aria-checked') === 'true')
    expect(ticked.map((box) => box.id)).toEqual(['section-member-10', 'section-member-11', 'section-member-12'])
    expect(screen.getByLabelText('Name').compareDocumentPosition(membersField()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(statusLine()).toBe('3 of 7 selected')
    expect(await violations(container)).toEqual([])
    expect(deutsch('section-members')).toBe('Mitglieder')
    expect(deutsch('section-members-hint')).toBe(
      'Ein Mitglied steht in höchstens einem Register. Wer hier ein Häkchen bekommt, verlässt sein bisheriges Register. Wer das Häkchen verliert, steht ohne Register da.',
    )
  })

  it('starts a new section without a tick', async () => {
    signedIn(choir(), roster())
    renderApp('/settings/sections/new')
    await screen.findByRole('group', { name: 'Members' })
    expect(rowNames()).toHaveLength(7)
    expect(within(membersField()).getAllByRole('checkbox').every((box) => box.getAttribute('aria-checked') === 'false')).toBe(true)
    expect(statusLine()).toBe('0 of 7 selected')
  })

  it('shows no list while no member exists', async () => {
    signedIn(choir(), [])
    renderApp('/settings/sections/2')
    await screen.findByRole('heading', { level: 1, name: 'Edit Alto' })
    await screen.findByText('Alto has no member.', { exact: false })
    expect(screen.queryByRole('group', { name: 'Members' })).toBeNull()
  })

  it('says at the end of a row what a save does', async () => {
    await openAlto()
    expect(rowEnd('Ben Tenor')).toBe('in Tenor')
    await userEvent.click(screen.getByText('Ben Tenor'))
    expect(checkbox('Ben Tenor').getAttribute('aria-checked')).toBe('true')
    expect(rowEnd('Ben Tenor')).toBe('moves from Tenor')
    expect(rowEnd('Anna Alt')).toBe('')
    await userEvent.click(checkbox('Anna Alt'))
    expect(rowEnd('Anna Alt')).toBe('loses the section')
    const dora = checkbox('Dora Frei').closest('li')!
    expect(within(dora).getByText('Inactive')).toBeTruthy()
    expect(rowEnd('Dora Frei')).toBe('')
    expect(checkbox('Dora Frei').closest('li')!.querySelector('label')!.className).toContain('min-h-11')
    expect(deutsch('section-member-in', { section: 'Tenor' })).toBe('in Tenor')
    expect(deutsch('section-member-moves', { section: 'Tenor' })).toBe('wechselt von Tenor')
    expect(deutsch('section-member-loses')).toBe('verliert das Register')
  })

  it('filters by name, by no section and by the ticked members', async () => {
    await openAlto()
    await userEvent.type(within(membersField()).getByRole('searchbox'), 'tenor')
    expect(rowNames()).toEqual(['Ben Tenor', 'Tim Tenor'])
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.clear(within(membersField()).getByRole('searchbox'))
    await userEvent.click(screen.getByRole('radio', { name: 'No section' }))
    expect(rowNames()).toEqual(['Dora Frei', 'Emil Frei'])
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(rowNames()).toEqual(['Anna Alt', 'Berta Alt', 'Clara Alt', 'Ben Tenor'])
    expect(screen.getByRole('radio', { name: 'All' })).toBeTruthy()
    expect(deutsch('members-filter')).toBe('Anzeigen')
    expect(deutsch('section-members-no-section')).toBe('Ohne Register')
    expect(deutsch('section-members-selected')).toBe('Ausgewählte')
  })

  it('never saves on Enter in the search field', async () => {
    const { requests, router } = await openAlto()
    await userEvent.type(within(membersField()).getByRole('searchbox'), 'Anna{Enter}')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(requests).toEqual([])
    expect(router.state.location.pathname).toBe('/settings/sections/2')
    expect(rowNames()).toEqual(['Anna Alt'])
  })

  it('keeps a row in place with the focus on its checkbox', async () => {
    await openAlto()
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    await userEvent.click(checkbox('Anna Alt'))
    expect(rowNames()).toEqual(['Anna Alt', 'Berta Alt', 'Clara Alt'])
    expect(document.activeElement).toBe(checkbox('Anna Alt'))
    await userEvent.click(screen.getByRole('radio', { name: 'No section' }))
    await userEvent.click(checkbox('Dora Frei'))
    expect(rowNames()).toEqual(['Dora Frei', 'Emil Frei'])
    expect(document.activeElement).toBe(checkbox('Dora Frei'))
  })

  it('sums up moves and losses in the status line', async () => {
    await openAlto()
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.click(checkbox('Tim Tenor'))
    await userEvent.click(checkbox('Anna Alt'))
    expect(statusLine()).toBe('4 of 7 selected, 2 move from other sections, one member loses its section')
    await userEvent.click(checkbox('Tim Tenor'))
    await userEvent.click(checkbox('Berta Alt'))
    await userEvent.click(checkbox('Clara Alt'))
    expect(statusLine()).toBe('1 of 7 selected, one member moves from another section, 3 lose their section')
    expect(
      [
        deutsch('section-members-status', { selected: 25, total: 97 }),
        deutsch('section-members-status-moving', { count: 2 }),
        deutsch('section-members-status-losing', { count: 1 }),
      ].join(', '),
    ).toBe('25 von 97 ausgewählt, 2 wechseln aus anderen Registern, ein Mitglied verliert sein Register')
    expect(
      [
        deutsch('section-members-status', { selected: 22, total: 97 }),
        deutsch('section-members-status-moving', { count: 1 }),
        deutsch('section-members-status-losing', { count: 3 }),
      ].join(', '),
    ).toBe('22 von 97 ausgewählt, ein Mitglied wechselt aus einem anderen Register, 3 verlieren ihr Register')
  })

  it('speaks the status line once it rests for 500 ms', async () => {
    await openAlto()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const region = within(membersField()).getByRole('status')
    expect(region.textContent).toBe('3 of 7 selected')
    await user.click(checkbox('Ben Tenor'))
    await user.click(checkbox('Tim Tenor'))
    await user.click(checkbox('Emil Frei'))
    expect(region.textContent).toBe('3 of 7 selected')
    await act(() => vi.advanceTimersByTimeAsync(500))
    expect(region.textContent).toBe('6 of 7 selected, 2 move from other sections')
  })

  it('offers to reset search and filter when no row is left', async () => {
    await openAlto()
    await userEvent.click(screen.getByRole('radio', { name: 'No section' }))
    await userEvent.type(within(membersField()).getByRole('searchbox'), 'Anna')
    expect(within(membersField()).queryAllByRole('listitem')).toEqual([])
    expect(within(membersField()).getByText('No member matches the search “Anna” and the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filter' }))
    const search = within(membersField()).getByRole('searchbox')
    expect((search as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(rowNames()).toHaveLength(7)
    expect(document.activeElement).toBe(search)
    expect(deutsch('members-empty-both', { term: 'Anna' })).toBe('Kein Mitglied passt auf die Suche „Anna“ und den Filter.')
    expect(deutsch('section-members-reset')).toBe('Suche und Filter zurücksetzen')
  })

  it('names the search term or the filter that leaves no row', async () => {
    signedIn(choir(), roster())
    renderApp('/settings/sections/new')
    await screen.findByRole('group', { name: 'Members' })
    await userEvent.type(within(membersField()).getByRole('searchbox'), 'xyz')
    expect(within(membersField()).getByText('No member matches the search “xyz”.')).toBeTruthy()
    await userEvent.clear(within(membersField()).getByRole('searchbox'))
    await userEvent.click(screen.getByRole('radio', { name: 'Selected' }))
    expect(within(membersField()).getByText('No member matches the filter.')).toBeTruthy()
  })
})

describe('saving the members of a section', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('puts the buttons and the alert region into the bar after the group "Members"', async () => {
    await openAlto()
    const bar = screen.getByRole('button', { name: 'Save' }).parentElement!.parentElement!
    expect(bar.className).toContain('sticky')
    expect(bar.className).toContain('border-t')
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(bar.firstElementChild?.getAttribute('role')).toBe('alert')
    expect(within(membersField()).queryByRole('button', { name: 'Save' })).toBeNull()
    expect(within(membersField()).queryByRole('button', { name: 'Cancel' })).toBeNull()
    expect(within(membersField()).queryByRole('alert')).toBeNull()
    expect(membersField().nextElementSibling).toBeNull()
    expect(bar.previousElementSibling?.contains(membersField())).toBe(true)
    expect(within(membersField()).getByRole('searchbox').closest('[data-slot=section]')).toBeNull()
    expect(screen.getByRole('radio', { name: 'All' }).closest('[data-slot=section]')).toBeNull()
    expect(checkbox('Anna Alt').closest('[data-slot=section]')).toBe(membersField().lastElementChild)
  })

  it('keeps the focus on "Save" while the list "Members" disappears and appears', async () => {
    const { queryClient } = await openAlto()
    const save = screen.getByRole('button', { name: 'Save' })
    save.focus()
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Members' })).toBeNull())
    expect(document.activeElement).toBe(save)
    server.use(http.get('*/api/members', () => HttpResponse.json(roster())))
    await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await screen.findByRole('group', { name: 'Members' })
    expect(document.activeElement).toBe(save)
  })

  it.each([
    ['/settings/sections/new', 'Add section'],
    ['/settings/sections/2', 'Edit Alto'],
  ])('moves the focus to the main heading of %s once "Try again" loads the list', async (address, heading) => {
    signedIn(choir(), roster())
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp(address)
    await userEvent.click(await retryInForm())
    await screen.findByRole('group', { name: 'Members' })
    await waitFor(() => expect(focusedHeading()).toBe(`H1 ${heading}`))
  })

  it('moves the focus to "Try again" of the form when a retry of the whole page loads all but the members', async () => {
    signedIn(choir(), roster())
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })), http.get('*/api/sections', () => HttpResponse.error(), { once: true }))
    renderApp('/settings/sections/2')
    await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    const retry = await retryInForm()
    await waitFor(() => expect(document.activeElement).toBe(retry))
  })

  it('leaves the focus on "Save" when it moved there while "Try again" loads the list', async () => {
    signedIn(choir(), roster())
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { queryClient } = renderApp('/settings/sections/2')
    const retry = await retryInForm()
    let release!: () => void
    const released = new Promise<void>((resolve) => (release = resolve))
    server.use(http.get('*/api/members', () => released.then(() => HttpResponse.json(roster()))))
    await userEvent.click(retry)
    await waitFor(() => expect(queryClient.isFetching({ queryKey: getListMembersQueryKey() })).toBe(1))
    const save = screen.getByRole('button', { name: 'Save' })
    act(() => save.focus())
    release()
    await screen.findByRole('group', { name: 'Members' })
    await act(resultRendered)
    expect(document.activeElement).toBe(save)
  })

  it('saves the ticks with the name and shows the saved counts', async () => {
    const { requests, router } = await openAlto()
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.click(checkbox('Tim Tenor'))
    await userEvent.click(checkbox('Anna Alt'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Alto was saved.')).toBeTruthy()
    expect(requests).toEqual(['change {"name":"Alto","memberIds":[30,31],"removedMemberIds":[10]}'])
    await waitFor(() => expect(counts()).toEqual(['No member', '4 members', 'No member', 'No member']))
  })

  it('marks the cached projects and gatherings as stale after a save', async () => {
    const { router, queryClient } = await openAlto()
    for (const queryKey of projectAndGatheringKeys) queryClient.setQueryData(queryKey, {})
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(projectAndGatheringKeys.map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated)).toEqual([true, true, true, true])
  })

  it('adds a new section with its ticked members', async () => {
    const requests = signedIn(choir(), roster())
    const { router } = renderApp('/settings/sections/new')
    await screen.findByRole('group', { name: 'Members' })
    await userEvent.type(screen.getByLabelText('Name'), 'Mezzo')
    await userEvent.click(checkbox('Emil Frei'))
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(await screen.findByText('Mezzo was saved.')).toBeTruthy()
    expect(requests).toEqual(['add {"name":"Mezzo","memberIds":[21,30],"removedMemberIds":[]}'])
    await waitFor(() => expect(counts()).toEqual(['No member', '3 members', 'One member', 'No member', '2 members']))
  })

  it('keeps the ticks when the name is taken', async () => {
    const { requests } = await openAlto()
    await userEvent.click(checkbox('Ben Tenor'))
    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'tenor')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true'))
    expect(checkbox('Ben Tenor').getAttribute('aria-checked')).toBe('true')
    expect(rowEnd('Ben Tenor')).toBe('moves from Tenor')
    expect(requests).toEqual([])
  })

  it('shows the alert in place of the list and saves only the name when the members fail to load', async () => {
    const requests = signedIn(choir(), roster())
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/settings/sections/new')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Members' })).toBeNull()
    await userEvent.type(screen.getByLabelText('Name'), 'Mezzo')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual(['add {"name":"Mezzo","memberIds":[],"removedMemberIds":[]}'])
    expect(deutsch('error-retry')).toBe('Erneut versuchen')
  })

  it('saves only the name and keeps the ticks while the members fail to load again', async () => {
    const { requests, queryClient } = await openAlto()
    await userEvent.click(checkbox('Ben Tenor'))
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/members'] }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Members' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(requests).toEqual(['change {"name":"Alto","memberIds":[],"removedMemberIds":[]}']))
  })

  it('brings the ticks back once the members load again', async () => {
    signedIn(choir(), roster())
    const { queryClient } = renderApp('/settings/sections/2')
    await screen.findByRole('group', { name: 'Members' })
    await userEvent.click(checkbox('Ben Tenor'))
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/members'] }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Members' })).toBeNull())
    server.use(http.get('*/api/members', () => HttpResponse.json(roster())))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/members'] }))
    expect((await screen.findByRole('checkbox', { name: /^Ben Tenor/ })).getAttribute('aria-checked')).toBe('true')
  })

  it('says in the question that unsaved ticks are lost by the deletion', async () => {
    await openAlto()
    await userEvent.click(checkbox('Emil Frei'))
    await openQuestion('Delete section')
    expect(
      screen.getByRole('alertdialog', {
        description: 'Alto has 3 members. They have no section afterwards. Their invitations and responses stay. Your changes to the members are lost then.',
      }),
    ).toBeTruthy()
    expect(deutsch('section-delete-unsaved')).toBe('Deine Änderungen an den Mitgliedern gehen dabei verloren.')
  })

  it('does not warn about a tick that another organizer saved meanwhile', async () => {
    const { queryClient } = await openAlto()
    await userEvent.click(checkbox('Emil Frei'))
    const meanwhile = roster()
    meanwhile.find((member) => member.id === 21)!.sectionId = 2
    server.use(http.get('*/api/members', () => HttpResponse.json(meanwhile)))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/members'] }))
    const question = await openQuestion('Delete section')
    expect(within(question).getByText(/^Alto has/).textContent).not.toContain('Your changes to the members are lost then.')
  })

  it('does not warn about ticks that are back as stored', async () => {
    await openAlto()
    await userEvent.click(checkbox('Emil Frei'))
    await userEvent.click(checkbox('Emil Frei'))
    const question = await openQuestion('Delete section')
    expect(within(question).getByText(/^Alto has/).textContent).not.toContain('Your changes to the members are lost then.')
  })
})

describe('check of the name of a section before the request', () => {
  it.each([
    ['', 'Fill in this field.'],
    ['x'.repeat(101), 'This is too long.'],
    ['Alt\to', 'This value is not valid.'],
  ])('refuses "%s"', async (value, text) => {
    const requests = signedIn()
    renderApp('/settings/sections/new')
    const name = await screen.findByLabelText<HTMLInputElement>('Name')
    expect([name.ariaRequired, name.required, name.ariaInvalid]).toEqual(['true', false, null])
    fireEvent.change(name, { target: { value } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(document.activeElement).toBe(name))
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(name.getAttribute('aria-describedby')!)?.textContent).toBe(text)
    expect(requests).toEqual([])
  })
})

describe('refusals and notices of sections', () => {
  it('says that a moved section no longer exists and follows a switch of the language', async () => {
    signedIn()
    const { switchTo } = renderApp('/settings/sections')
    const down = await screen.findByRole('button', { name: 'Move Alto down' })
    server.use(http.post('*/api/sections/:id/move', gone), http.get('*/api/sections', () => HttpResponse.json(choir().filter(({ name }) => name !== 'Alto'))))
    await userEvent.click(down)
    const alert = (await screen.findByText('This section no longer exists.')).closest<HTMLElement>('[role="alert"]')!
    expect(within(alert).queryByRole('link')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })))
    switchTo('de')
    expect(screen.getByText('Dieses Register gibt es nicht mehr.')).toBeTruthy()
  })

  it('states a move in the language chosen afterwards', async () => {
    signedIn()
    const { switchTo } = renderApp('/settings/sections')
    await userEvent.click(await screen.findByRole('button', { name: 'Move Alto down' }))
    const status = await screen.findByText(/^Alto .*3.*4/)
    switchTo('de')
    expect(status.textContent).toBe(deutsch('sections-moved', { name: 'Alto', place: 3, total: 4 }))
  })

  it.each([
    ['a deleted section', gone, 'This section no longer exists.'],
    ['a refusal without a reason', withoutReason, notAcceptedInForm],
  ])('names %s in the form and returns the focus to "Save"', async (_, answer, text) => {
    signedIn()
    server.use(http.put('*/api/sections/2', answer))
    renderApp('/settings/sections/2')
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })
    await userEvent.click(save)
    expect((await screen.findByText(text)).closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Alto')
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('names the taken name in the language chosen afterwards', async () => {
    signedIn()
    server.use(http.put('*/api/sections/2', () => refusal('name', 'taken', 'Bass')))
    const { switchTo } = renderApp('/settings/sections/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await screen.findByText('A section named Bass already exists. Choose another name.')
    switchTo('de')
    expect(screen.getByText(deutsch('error-section-taken', { conflict: 'Bass' }))).toBeTruthy()
  })
})

const arrows = () => screen.getAllByRole('button', { name: / (up|down)$/ })

async function moveAltoUp() {
  signedIn(choir(), membersOf(2, 1))
  renderApp('/settings/sections')
  const pressed = await screen.findByRole('button', { name: 'Move Alto up' })
  const move = heldRequest('*/api/sections/:id/move', 'post')
  server.use(move.handler)
  await userEvent.click(pressed)
  await move.asked()
  return { pressed, move }
}

describe('move of a section that runs', () => {
  showSignsAtOnce()

  it('fades and disables every other arrow and spins in the pressed one, which keeps its name', async () => {
    const { pressed, move } = await moveAltoUp()
    await waitFor(() => expect(spinningControls()).toEqual([pressed]))
    expect(pressed.getAttribute('aria-label')).toBe('Move Alto up')
    expect(isLocked(pressed)).toBe(true)
    const others = arrows().filter((arrow) => arrow !== pressed)
    expect(others).toHaveLength(7)
    for (const arrow of others) expect([arrow.matches(':disabled'), arrow.classList.contains('opacity-40')]).toEqual([true, true])
    await userEvent.click(screen.getByRole('button', { name: 'Move Bass up' }), { pointerEventsCheck: 0 })
    expect(move.count()).toBe(1)
    move.answer(new HttpResponse(null, { status: 500 }))
    expect(await screen.findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(pressed)).toBe(false))
    expect(document.activeElement).toBe(pressed)
    expect(arrows().some((arrow) => arrow.classList.contains('opacity-40'))).toBe(false)
  })

  it('shows "Saving …" in place of the number of members under reduced motion', async () => {
    reduceMotion()
    const { pressed, move } = await moveAltoUp()
    await waitFor(() => expect(counts()).toEqual(['No member', 'Saving …', 'No member', 'No member']))
    expect(spinningControls()).toEqual([])
    expect(pressed.getAttribute('aria-label')).toBe('Move Alto up')
    move.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(counts()).toEqual(['No member', 'One member', 'No member', 'No member']))
  })
})
