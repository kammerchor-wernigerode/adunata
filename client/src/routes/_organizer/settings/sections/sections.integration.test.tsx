// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListMembersMockHandler } from '@/api/generated/api.msw'
import type { Member, Section } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }

const choir = (): Section[] => [
  { id: 1, name: 'Soprano' },
  { id: 2, name: 'Alto' },
  { id: 3, name: 'Tenor' },
  { id: 4, name: 'Bass' },
]

/** Serves the sections like the server does and records every request that changes them. */
function signedIn(initial: Section[] = choir()) {
  let sections = [...initial]
  const requests: string[] = []
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListMembersMockHandler([ada]),
    http.get('*/api/sections', () => HttpResponse.json(sections)),
    http.post('*/api/sections', async ({ request }) => {
      const { name } = (await request.json()) as { name: string }
      const taken = sections.find((section) => section.name.toLowerCase() === name.trim().toLowerCase())
      if (taken) return HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: taken.name }] }, { status: 422 })
      const added = { id: 99, name: name.trim() }
      sections = [...sections, added]
      requests.push('add')
      return HttpResponse.json(added, { status: 201 })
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
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

function names(): string[] {
  return within(screen.getByRole('main').querySelector('ul')!)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

function moveStatus(): HTMLElement {
  return [...screen.getAllByRole('status')].find((region) => region.classList.contains('sr-only'))!
}

/** Presses the button of the deletion with fake timers that the test advances. */
async function pressDelete() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Delete section' }))
  return user
}

describe('list of sections', () => {
  it('opens from the settings entry of the header, which is current on every page of the sections', async () => {
    signedIn()
    const { router } = renderApp('/members')
    const navigation = await screen.findByRole('navigation', { name: 'Main navigation' })
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent)).toEqual(['Gatherings', 'Members', 'Settings'])
    await userEvent.click(within(navigation).getByRole('link', { name: 'Settings' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    await screen.findByRole('link', { name: 'Alto' })
    expect(screen.getByRole('main').textContent).not.toMatch(/was (saved|deleted)/)
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    for (const page of ['/settings/sections', '/settings/sections/new', '/settings/sections/2']) {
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
    const alert = await screen.findByText('Something went wrong. Try again.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(names()).toEqual(['Soprano', 'Alto', 'Tenor', 'Bass'])
  })

  it('invites to add the first section without a page action', async () => {
    signedIn([])
    const { container } = renderApp('/settings/sections')
    expect(await screen.findByRole('heading', { level: 2, name: 'No sections yet' })).toBeTruthy()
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

  it('returns to the list on cancel without adding a section', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual([])
  })

  it('names the section in the heading of its form', async () => {
    signedIn()
    renderApp('/settings/sections/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Alto' })).toBeTruthy()
    expect(deutsch('section-edit-title', { name: 'Alto' })).toBe('Alto bearbeiten')
  })
})

describe('deletion of a section', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('offers to withdraw and warns', async () => {
    const requests = signedIn()
    renderApp('/settings/sections/2')
    await pressDelete()
    expect(screen.getByRole('button', { name: 'Withdraw deletion' })).toBeTruthy()
    const status = screen.getAllByRole('status').find((region) => region.querySelector('[data-variant="warning"]'))!
    expect(status.textContent).toBe('Alto will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.')
    expect(deutsch('section-delete-pending', { name: 'Alto' })).toBe(
      'Alto wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Register. Das Löschen lässt sich dann nicht mehr widerrufen.',
    )
    expect(requests).toEqual([])
  })

  it('withdraws the deletion', async () => {
    const requests = signedIn()
    renderApp('/settings/sections/2')
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(requests).toEqual([])
    expect(screen.getByRole('button', { name: 'Delete section' })).toBeTruthy()
    expect(screen.getByText('Alto stays.')).toBeTruthy()
  })

  it('deletes after ten seconds and confirms it on the list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/2')
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(requests).toEqual([])
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
    expect(requests).toEqual(['delete'])
    const alert = await screen.findByText('Alto was deleted.')
    expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement)
    expect(router.state.location.href).toBe('/settings/sections')
    await waitFor(() => expect(names()).toEqual(['Soprano', 'Tenor', 'Bass']))
    expect(deutsch('sections-deleted', { name: 'Alto' })).toBe('Alto ist gelöscht.')
  })

  it('offers no withdrawal once the deletion is sent', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.delete('*/api/sections/:id', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { router } = renderApp('/settings/sections/2')
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(pending).toHaveLength(1))
    expect(screen.queryByRole('button', { name: 'Withdraw deletion' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete section' }).matches(':disabled')).toBe(true)
    expect(screen.getByLabelText('Name').matches(':disabled')).toBe(true)
    expect(screen.getByRole('main').querySelector('[data-variant="warning"]')).toBeNull()
    for (const answer of pending) answer()
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/sections'))
  })

  it('stops the time and lets it run on from the rest', async () => {
    const requests = signedIn()
    const { container } = renderApp('/settings/sections/2')
    const user = await pressDelete()
    const announcement = container.querySelector('section [role="status"].sr-only')!
    await act(() => vi.advanceTimersByTimeAsync(3000))
    const pause = screen.getByRole('button', { name: 'Pause the time' })
    pause.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Let the time run' })).toBe(document.activeElement)
    expect(announcement.textContent).toBe('The time stands still. Nothing is deleted until you let it run.')
    await act(() => vi.advanceTimersByTimeAsync(60000))
    expect(requests).toEqual([])
    const undo = screen.getByRole('button', { name: 'Withdraw deletion' })
    expect(undo.textContent).toBe('Withdraw deletion (7)')
    expect(undo.querySelector<HTMLElement>('.animate-drain')!.style.animationPlayState).toBe('paused')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Pause the time' })).toBe(document.activeElement)
    expect(announcement.textContent).toBe('The time runs again.')
    await act(() => vi.advanceTimersByTimeAsync(6000))
    expect(requests).toEqual([])
    expect(announcement.textContent).toBe('The time runs again.')
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(requests).toEqual(['delete']))
  })

  it('keeps the part of a second that passed before a pause', async () => {
    const requests = signedIn()
    renderApp('/settings/sections/2')
    const user = await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(3500))
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    await act(() => vi.advanceTimersByTimeAsync(60000))
    expect(screen.getByRole('button', { name: 'Withdraw deletion' }).textContent).toBe('Withdraw deletion (7)')
    await user.click(screen.getByRole('button', { name: 'Let the time run' }))
    await act(() => vi.advanceTimersByTimeAsync(500))
    expect(screen.getByRole('button', { name: 'Withdraw deletion' }).textContent).toBe('Withdraw deletion (6)')
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(requests).toEqual([])
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(requests).toEqual(['delete']))
  })

  it('withdraws while the time stands', async () => {
    const requests = signedIn()
    renderApp('/settings/sections/2')
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    await user.click(screen.getByRole('button', { name: 'Withdraw deletion' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(requests).toEqual([])
    expect(screen.queryByRole('button', { name: /the time/ })).toBeNull()
    expect(screen.getByText('Alto stays.')).toBeTruthy()
  })

  it('sends nothing when the organizer leaves the page while the time stands', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/2')
    const user = await pressDelete()
    await user.click(screen.getByRole('button', { name: 'Pause the time' }))
    await act(() => router.navigate({ to: '/settings/sections' }))
    await act(() => vi.advanceTimersByTimeAsync(60000))
    expect(requests).toEqual([])
  })

  it('sends nothing when the organizer leaves the page', async () => {
    const requests = signedIn()
    const { router } = renderApp('/settings/sections/2')
    await pressDelete()
    await act(() => router.navigate({ to: '/settings/sections' }))
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(requests).toEqual([])
  })
})
