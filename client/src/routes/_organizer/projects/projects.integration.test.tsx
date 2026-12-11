// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler } from '@/api/generated/api.msw'
import type { Member, Project } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, organizer: true }

/** What a project without a gathering carries besides id, name and description. */
const unspanned = { firstDay: null, lastDay: null, gatheringCount: 0, past: false }

const oratorio: Project = { id: 7, name: 'Weihnachtsoratorium', description: null, ...unspanned }

/** Serves the projects like the server does and records every request that changes them. */
function signedIn(initial: Project[] = [oratorio]) {
  let projects = [...initial]
  const requests: string[] = []
  function taken(name: string, id?: number) {
    const conflict = projects.find((project) => project.id !== id && project.name.toLowerCase() === name.trim().toLowerCase())
    return conflict && HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: conflict.name }] }, { status: 422 })
  }
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListGatheringsMockHandler({ upcoming: [], past: [] }),
    http.get('*/api/projects/:id', ({ params }) => {
      const project = projects.find((candidate) => String(candidate.id) === params.id)
      return project ? HttpResponse.json(project) : new HttpResponse(null, { status: 404 })
    }),
    http.post('*/api/projects', async ({ request }) => {
      const { name, description } = (await request.json()) as { name: string; description: string }
      const refusal = taken(name)
      if (refusal) return refusal
      const created = { ...unspanned, id: 99, name: name.trim(), description: description.trim() || null }
      projects = [...projects, created]
      requests.push('create')
      return HttpResponse.json(created, { status: 201 })
    }),
    http.put('*/api/projects/:id', async ({ params, request }) => {
      const { name, description } = (await request.json()) as { name: string; description: string }
      const refusal = taken(name, Number(params.id))
      if (refusal) return refusal
      const changed = { ...unspanned, id: Number(params.id), name: name.trim(), description: description.trim() || null }
      projects = projects.map((project) => (project.id === changed.id ? changed : project))
      requests.push('change')
      return HttpResponse.json(changed)
    }),
    http.delete('*/api/projects/:id', ({ params }) => {
      requests.push('delete')
      projects = projects.filter((project) => String(project.id) !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

async function save() {
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

/** Presses the button of the deletion with fake timers that the test advances. */
async function pressDelete() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: 'Delete project' }))
  return user
}

describe('gathering list', () => {
  it('offers to create a project before a gathering, also without any project', async () => {
    signedIn([])
    const { router } = renderApp('/gatherings')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    const links = within(heading.parentElement!.parentElement!).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Create project', 'Create gathering'])
    expect(links.map((link) => link.getAttribute('data-variant'))).toEqual(['outline', 'default'])
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    await userEvent.click(links[0]!)
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/new'))
    expect(deutsch('projects-create')).toBe('Projekt anlegen')
  })

  it('marks gatherings as the current entry on every page of a project', async () => {
    signedIn()
    const { router } = renderApp('/projects/new')
    const navigation = await screen.findByRole('navigation', { name: 'Main navigation' })
    for (const page of ['/projects/new', '/projects/7', '/projects/7/edit']) {
      await act(() => router.navigate({ to: page }))
      await waitFor(() => expect(within(navigation).getByRole('link', { name: 'Gatherings' }).getAttribute('aria-current')).toBe('page'))
      const current = within(navigation)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
      expect(current).toHaveLength(1)
    }
  })
})

describe('form of a project', () => {
  it('shows heading, alert region, fields and actions of a new project', async () => {
    signedIn()
    const { container } = renderApp('/projects/new')
    expect(await screen.findByRole('heading', { level: 1, name: 'Create project' })).toBeTruthy()
    const form = container.querySelector('form')!
    expect(within(form).getByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText('Name')).toBeTruthy()
    expect(screen.getByLabelText('Description').getAttribute('rows')).toBe('6')
    expect(screen.queryByRole('button', { name: 'Delete project' })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-create-title')).toBe('Projekt anlegen')
  })

  it('saves a new project and opens its page with the alert in focus', async () => {
    signedIn([])
    const { router } = renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Weihnachtsoratorium')
    await save()
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/99'))
    const alert = await screen.findByText('Weihnachtsoratorium was saved.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/projects/99')
    expect(deutsch('project-saved', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium ist gespeichert.')
  })

  it('refuses an empty name at the field', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'name', code: 'required' }] }, { status: 422 })))
    renderApp('/projects/new')
    await screen.findByLabelText('Name')
    await save()
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe('Fill in this field.')
  })

  it('refuses a name that is too long', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'name', code: 'tooLong' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'x')
    await save()
    expect(await screen.findByText('This is too long.')).toBeTruthy()
  })

  it('refuses a taken name with the stored name', async () => {
    signedIn()
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'weihnachtsoratorium')
    await save()
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText('A project named Weihnachtsoratorium already exists. Choose another name.')).toBeTruthy()
    expect(deutsch('error-project-taken', { conflict: 'Weihnachtsoratorium' })).toBe('Ein Projekt mit dem Namen Weihnachtsoratorium gibt es schon. Wähle einen anderen Namen.')
  })

  it('counts a description that is too long', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'description', code: 'tooLong' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    const description = screen.getByLabelText('Description')
    await userEvent.click(description)
    await userEvent.paste('x'.repeat(2010))
    await save()
    await waitFor(() => expect(document.activeElement).toBe(description))
    expect(description.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('The description has 2010 characters. At most 2,000 are allowed.')).toBeTruthy()
    expect(deutsch('error-project-description-too-long', { count: '2010' })).toBe('Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000.')
  })

  it('keeps the values and names an unexpected failure', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await userEvent.type(screen.getByLabelText('Description'), 'Johannes')
    await save()
    const alert = await screen.findByText('Something went wrong. Try again.')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Passion')
    expect(screen.getByLabelText<HTMLTextAreaElement>('Description').value).toBe('Johannes')
  })

  it('sends a save without a session to the sign-in page', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => new HttpResponse(null, { status: 401 })))
    const { router } = renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it('sends the form of a project deleted elsewhere to the gathering list', async () => {
    signedIn()
    const { router, queryClient } = renderApp('/projects/7/edit')
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })).toBeTruthy()
    server.use(http.get('*/api/projects/:id', () => new HttpResponse(null, { status: 404 })))
    await act(() => queryClient.refetchQueries())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('locks every field and button while saving', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.post('*/api/projects', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return new HttpResponse(null, { status: 500 })
      }),
    )
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    await waitFor(() => expect(pending).toHaveLength(1))
    for (const control of [screen.getByLabelText('Name'), screen.getByLabelText('Description'), screen.getByRole('button', { name: 'Save' }), screen.getByRole('button', { name: 'Cancel' })]) {
      expect(control.matches(':disabled')).toBe(true)
    }
    for (const answer of pending) answer()
  })

  it('cancels a new project to the gathering list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/projects/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(requests).toEqual([])
  })

  it('cancels an existing project to its page', async () => {
    signedIn()
    const { router } = renderApp('/projects/7/edit')
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(deutsch('project-edit-title', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium bearbeiten')
  })

  it('sends an unknown project to the gathering list', async () => {
    signedIn()
    const { router } = renderApp('/projects/5/edit')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })
})

describe('deletion of a project', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('warns without a sentence of consequence and withdraws', async () => {
    const requests = signedIn()
    renderApp('/projects/7/edit')
    const user = await pressDelete()
    const withdraw = screen.getByRole('button', { name: 'Withdraw deletion' })
    expect(withdraw.getAttribute('data-variant')).toBe('outline')
    expect(document.activeElement).toBe(withdraw)
    const status = screen.getAllByRole('status').find((region) => region.querySelector('[data-variant="warning"]'))!
    expect(status.textContent).toBe('Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.')
    await user.click(withdraw)
    await act(() => vi.advanceTimersByTimeAsync(15000))
    expect(requests).toEqual([])
    expect(screen.getByText('Weihnachtsoratorium stays.')).toBeTruthy()
    expect(deutsch('project-delete')).toBe('Projekt löschen')
    expect(deutsch('project-delete-pending', { name: 'Weihnachtsoratorium' })).toBe(
      'Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.',
    )
  })

  it('deletes after ten seconds and confirms it on the gathering list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/projects/7/edit')
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(requests).toEqual(['delete'])
    const alert = await screen.findByText('Weihnachtsoratorium was deleted.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/gatherings')
    expect(deutsch('project-deleted', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium ist gelöscht.')
  })

  it('treats a project already gone as deleted and forgets it', async () => {
    signedIn()
    server.use(http.delete('*/api/projects/:id', () => new HttpResponse(null, { status: 404 })))
    const { router, queryClient } = renderApp('/projects/7/edit')
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(queryClient.getQueryData(['/api/projects/7'])).toBeUndefined()
  })

  it('keeps the form open when the deletion fails', async () => {
    signedIn()
    server.use(http.delete('*/api/projects/:id', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/edit')
    await pressDelete()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    const alert = await screen.findByText('Something went wrong. Try again.')
    expect(alert.closest('section')?.querySelector('h2')?.textContent).toBe('Delete project')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/edit')
  })
})

describe('page of a project', () => {
  it('shows name, line, action and no description', async () => {
    signedIn()
    const { container } = renderApp('/projects/7')
    expect(await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
    expect(screen.getByText('No gatherings yet').className).toContain('text-muted-foreground')
    expect(screen.getByRole('link', { name: 'Edit project' }).getAttribute('data-variant')).toBe('outline')
    expect(screen.queryByRole('button', { name: 'Full description' })).toBeNull()
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    expect(document.title).toContain('Weihnachtsoratorium')
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-no-gatherings')).toBe('Noch keine Treffen')
    expect(deutsch('project-edit')).toBe('Projekt bearbeiten')
  })

  it('cuts a long description until the organizer asks for all of it', async () => {
    const description = `${'Bach '.repeat(300)}\nKantate`
    signedIn([{ ...oratorio, description: description.slice(0, 2000) }])
    renderApp('/projects/7')
    const text = await screen.findByText(/^Bach Bach/)
    expect(text.className).toContain('line-clamp-8')
    expect(text.className).toContain('whitespace-pre-line')
    await userEvent.click(screen.getByRole('button', { name: 'Full description' }))
    expect(text.className).not.toContain('line-clamp-8')
    expect(screen.queryByRole('button', { name: 'Full description' })).toBeNull()
    expect(document.activeElement).toBe(text)
    expect(deutsch('project-full-description')).toBe('Ganze Beschreibung')
  })

  it('counts characters, not code units, of a description', async () => {
    signedIn([{ ...oratorio, description: '🎵'.repeat(500) }])
    renderApp('/projects/7')
    await screen.findByText(/^🎵/)
    expect(screen.queryByRole('button', { name: 'Full description' })).toBeNull()
  })

  it('wraps a long name', async () => {
    signedIn([{ ...oratorio, name: 'x'.repeat(100) }])
    renderApp('/projects/7')
    expect((await screen.findByRole('heading', { level: 1 })).className).toContain('break-words')
  })

  it('opens the form from its action', async () => {
    signedIn()
    const { router } = renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('link', { name: 'Edit project' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7/edit'))
  })

  it('sends an unknown project to the gathering list', async () => {
    signedIn()
    const { router } = renderApp('/projects/5')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })
})
