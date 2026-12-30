// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createProject, getListMembersQueryKey, getListSectionsQueryKey, listOrganizers } from '@/api/generated/api'
import { getLegalLinksMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListProjectsMockHandler, getListSectionsMockHandler, getReadSettingsMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { refuseBrowserStorage } from '@/testing/browserHistory'
import { recordAlerts, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { recordRequests, setupApiServer } from '@/testing/server'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const ada: Member = { id: 12, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: 3 }
const expired = () => new HttpResponse(null, { status: 401 })
const signedOutText = 'You are signed out. Sign in again.'
const changeLostText = 'Your last change is not saved.'
const storedPage = 'adunata.page-after-sign-in'

let hasSession = true

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  hasSession = true
  server.use(
    getLegalLinksMockHandler({}),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getListProjectsMockHandler([]),
    getListMembersMockHandler([ada]),
    getListSectionsMockHandler([{ id: 3, name: 'Alto' }]),
    getReadSettingsMockHandler({ settings: [], mailPasswordSet: false }),
    http.get('*/api/organizers', () => HttpResponse.json([])),
    http.get('*/api/members/:id', () => HttpResponse.json(ada)),
    http.get('*/api/session', () => (hasSession ? HttpResponse.json(ada) : expired())),
    http.delete('*/api/session', () => {
      hasSession = false
      return new HttpResponse(null, { status: 204 })
    }),
    http.post('*/api/sessions', () => {
      hasSession = true
      return HttpResponse.json(ada, { status: 201 })
    }),
  )
})

afterEach(() => window.history.replaceState(null, '', '/'))

function endSession(...refused: Parameters<typeof server.use>) {
  hasSession = false
  server.use(...refused)
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const mailField = () => screen.findByRole('textbox', { name: 'Mail address' })
const warning = () => document.querySelector('[data-slot="alert"][data-variant="warning"]')?.textContent
const saveRefused = () => act(() => createProject({ name: 'Passion', description: null }))

async function openLinkAndSignIn(secret = 'abc123') {
  window.history.replaceState(null, '', `/sign-in#${secret}`)
  act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')))
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
}

async function signOut() {
  await userEvent.click(await screen.findByRole('button', { name: 'Account of Ada Lovelace' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
  await heading('Sign in')
}

function openGatheringsBeforeSignInPageShows({ history, navigate }: ReturnType<typeof renderApp>['router']) {
  const unsubscribe = history.subscribe(({ location }) => {
    if (location.pathname !== '/sign-in') return
    unsubscribe()
    void navigate({ to: '/gatherings' })
  })
}

function descriptionOf(element: HTMLElement) {
  return element.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')
}

describe('warning after the session ended', () => {
  it.each([
    ['en', 'Mail address', signedOutText],
    ['de', 'Mailadresse', 'Du bist abgemeldet. Melde dich neu an.'],
  ] as const)('describes the focused mail address in %s after a refused load', async (locale, label, text) => {
    const { router, container } = renderApp('/gatherings', locale)
    await waitFor(() => expect(router.state.status).toBe('idle'))
    await screen.findByRole('heading', { level: 1 })
    endSession(http.get('*/api/members', expired))
    await act(() => router.navigate({ to: '/members' }))
    const mail = await screen.findByRole('textbox', { name: label })
    expect(warning()).toBe(text)
    expect(descriptionOf(mail)).toContain(text)
    await waitFor(() => expect(document.activeElement).toBe(mail))
    expect(await violations(container)).toEqual([])
  })

  it('names the lost change of a refused save, and no alert showed at the form', async () => {
    const { container } = renderApp('/members/12')
    await userEvent.type(await screen.findByRole('textbox', { name: 'First name' }), ' Augusta')
    endSession(http.put('*/api/members/12', expired))
    const alerts = recordAlerts()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const mail = await mailField()
    expect(warning()).toBe(signedOutText + changeLostText)
    expect(descriptionOf(mail)).toContain(changeLostText)
    expect([...alerts]).toEqual([])
    expect(await violations(container)).toEqual([])
  })

  it('names the lost change of a save that answers after a load', async () => {
    const { queryClient } = renderApp('/members')
    await heading('Members')
    const save = heldRequest('*/api/projects', 'post')
    endSession(save.handler, http.get('*/api/members', expired))
    const saved = createProject({ name: 'Passion', description: null })
    await save.asked()
    await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await mailField()
    expect(warning()).toBe(signedOutText)
    const announced = within(document.querySelector<HTMLElement>('[data-slot="alert"]')!).getByRole('status')
    save.answer(expired())
    await act(() => saved)
    expect(warning()).toBe(signedOutText + changeLostText)
    expect(announced.textContent, 'a region that a screen reader knew before the sentence').toBe(changeLostText)
  })

  it('stays when the person asks for another address', async () => {
    server.use(http.post('*/api/sign-in-requests', () => new HttpResponse(null, { status: 202 })))
    renderApp('/members')
    await heading('Members')
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await userEvent.type(await mailField(), 'ada@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Enter another address' }))
    await mailField()
    expect(warning()).toBe(signedOutText + changeLostText)
  })

  it('stays away when somebody without a session opens an address', async () => {
    hasSession = false
    renderApp('/members')
    await mailField()
    expect(warning()).toBeUndefined()
  })

  it('stays away after a sign-out that follows a new sign-in', async () => {
    wideContainers()
    renderApp('/members')
    await heading('Members')
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await mailField()
    await openLinkAndSignIn()
    await heading('Members')
    await signOut()
    expect(warning()).toBeUndefined()
  })

  it('stays away when a load and a save answer after the sign-out, and the list of gatherings opens next', async () => {
    wideContainers()
    const { queryClient } = renderApp('/members')
    await heading('Members')
    const save = heldRequest('*/api/projects', 'post')
    const load = heldRequest('*/api/organizers')
    server.use(save.handler, load.handler)
    const answers = [createProject({ name: 'Passion', description: null }), listOrganizers()]
    await save.asked()
    await load.asked()
    await signOut()
    save.answer(expired())
    load.answer(expired())
    await act(() => Promise.all(answers))
    expect(queryClient.isFetching()).toBe(0)
    expect(warning()).toBeUndefined()
    await openLinkAndSignIn()
    expect(await heading('Gatherings')).toBeTruthy()
  })
})

describe('request from before a new sign-in', () => {
  it('leaves the new session alone, whose own refused save still opens the sign-in page', async () => {
    wideContainers()
    const { router } = renderApp('/members')
    await heading('Members')
    const save = heldRequest('*/api/projects', 'post')
    server.use(save.handler)
    const saved = createProject({ name: 'Passion', description: null })
    await save.asked()
    await signOut()
    await openLinkAndSignIn()
    await heading('Gatherings')
    save.answer(expired())
    await act(() => saved)
    expect(router.history.location.pathname).toBe('/gatherings')
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await mailField()
    expect(warning()).toBe(signedOutText + changeLostText)
  })
})

describe('several requests after the session ended', () => {
  it('open the sign-in page once', async () => {
    const { router, queryClient } = renderApp('/members')
    await heading('Members')
    const entries = router.history.length
    endSession(http.get('*/api/members', expired), http.get('*/api/sections', expired), http.post('*/api/projects', expired))
    await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await act(() => queryClient.refetchQueries({ queryKey: getListSectionsQueryKey() }))
    await saveRefused()
    await mailField()
    expect(router.history.length).toBe(entries + 1)
  })
})

describe('navigation that takes the place of the one to the sign-in page', () => {
  it.each([
    ['whose load is refused', expired],
    ['whose load still answers', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })],
  ])('ends on the sign-in page after a page %s', async (_case, answer) => {
    const { router } = renderApp('/members')
    await heading('Members')
    endSession(http.post('*/api/projects', expired), http.get('*/api/gatherings', answer))
    openGatheringsBeforeSignInPageShows(router)
    await saveRefused()
    await mailField()
    expect(router.history.location.pathname).toBe('/sign-in')
    expect(warning()).toBe(signedOutText + changeLostText)
  })

  it('ends on the sign-in page without a warning after a sign-out', async () => {
    wideContainers()
    const { router } = renderApp('/members')
    await heading('Members')
    server.use(http.get('*/api/gatherings', expired))
    openGatheringsBeforeSignInPageShows(router)
    await signOut()
    expect(router.history.location.pathname).toBe('/sign-in')
    expect(warning()).toBeUndefined()
  })
})

describe('page after the next sign-in', () => {
  it('is the page the session ended on, and only once', async () => {
    wideContainers()
    const { router } = renderApp('/members/12')
    await screen.findByRole('textbox', { name: 'First name' })
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await mailField()
    expect(localStorage.getItem(storedPage)).toBe('/members/12')
    await openLinkAndSignIn()
    await waitFor(() => expect(router.state.location.pathname).toBe('/members/12'))
    expect(localStorage.getItem(storedPage), 'the address after its use').toBe('')
    await signOut()
    await openLinkAndSignIn()
    expect(await heading('Gatherings')).toBeTruthy()
  })

  it('is the list of gatherings after a sign-out', async () => {
    wideContainers()
    renderApp('/members/12')
    await screen.findByRole('textbox', { name: 'First name' })
    localStorage.setItem(storedPage, '/members/12')
    window.dispatchEvent(new StorageEvent('storage', { key: storedPage }))
    await signOut()
    expect(localStorage.getItem(storedPage), 'a value that the other tabs take over').toBe('')
    await openLinkAndSignIn()
    expect(await heading('Gatherings')).toBeTruthy()
  })

  it('is the list of gatherings once another tab used or cleared the address', async () => {
    hasSession = false
    renderApp('/members')
    await mailField()
    expect(localStorage.getItem(storedPage)).toBe('/members')
    localStorage.setItem(storedPage, '')
    window.dispatchEvent(new StorageEvent('storage', { key: storedPage }))
    await openLinkAndSignIn()
    expect(await heading('Gatherings')).toBeTruthy()
  })

  it('keeps the search of an address opened without a session', async () => {
    hasSession = false
    renderApp('/members?sections=3')
    await mailField()
    await openLinkAndSignIn()
    await heading('Members')
    expect(screen.getByRole('button', { name: /^Alto/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('is not the target of a link that was never pressed', async () => {
    const { router, queryClient } = renderApp('/gatherings')
    await heading('Gatherings')
    endSession(http.post('*/api/projects', expired))
    await queryClient.invalidateQueries({ queryKey: ['/api/session'], refetchType: 'none' })
    const requests = recordRequests(server)
    await act(() => router.preloadRoute({ to: '/settings' }))
    expect(requests).toContain('GET /api/session')
    expect(localStorage.getItem(storedPage)).toBeNull()
    await saveRefused()
    await mailField()
    expect(localStorage.getItem(storedPage)).toBe('/gatherings')
  })

  it('is known in the same tab when the browser refuses to store it', async () => {
    refuseBrowserStorage()
    const { router } = renderApp('/members/12')
    await screen.findByRole('textbox', { name: 'First name' })
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await mailField()
    await openLinkAndSignIn()
    await waitFor(() => expect(router.state.location.pathname).toBe('/members/12'))
  })

  it('leaves the name searched for out of the storage', async () => {
    renderApp('/members')
    await userEvent.type(await screen.findByRole('searchbox'), 'lovelace')
    endSession(http.post('*/api/projects', expired))
    await saveRefused()
    await mailField()
    expect(localStorage.getItem(storedPage)).toBe('/members')
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('lovelace')
  })

  it.each([
    ['/members?q=lovelace', '/members'],
    ['/members?sections=3,lovelace&q=lovelace', '/members?sections=%223%22'],
    ['/members/lovelace', null],
  ])('leaves a name in the address %s out of the storage', async (address, stored) => {
    hasSession = false
    renderApp(address)
    await mailField()
    expect(localStorage.getItem(storedPage)).toBe(stored)
  })

  it('is no personal link, whose secret stays out of the storage', async () => {
    server.use(
      http.get('*/api/invitation', () => new HttpResponse(null, { status: 404 })),
      http.get('*/api/project', () => new HttpResponse(null, { status: 404 })),
    )
    window.history.replaceState(null, '', '/invitation#s3cret')
    const { router, queryClient } = renderApp('/invitation')
    await heading('This link is not valid')
    expect(router.state.location.pathname).toBe('/invitation')
    endSession()
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/session'] }))
    expect(JSON.stringify([localStorage, sessionStorage])).not.toMatch(/invitation|s3cret/)
  })

  it('survives an expired sign-in link', async () => {
    hasSession = false
    const { router } = renderApp('/members/12')
    await mailField()
    server.use(http.post('*/api/sessions', expired, { once: true }))
    await openLinkAndSignIn()
    await heading('This link no longer works')
    await openLinkAndSignIn('def456')
    await waitFor(() => expect(router.state.location.pathname).toBe('/members/12'))
  })

  it.each(['https://evil.example/members', '//evil.example/members', '/\\evil.example/members', 'javascript:alert(1)', '/sign-in', '/no/such/page'])('is the list of gatherings when the browser stores %s', async (stored) => {
    hasSession = false
    localStorage.setItem(storedPage, stored)
    const { router } = renderApp('/sign-in')
    await mailField()
    await openLinkAndSignIn()
    await heading('Gatherings')
    expect(router.state.location.pathname).toBe('/gatherings')
  })
})
