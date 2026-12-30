// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createProject, getListMembersQueryKey, getListSectionsQueryKey, listOrganizers } from '@/api/generated/api'
import { getLegalLinksMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListProjectsMockHandler, getListSectionsMockHandler, getReadSettingsMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { recordAlerts, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const ada: Member = { id: 12, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: 3 }
const expired = () => new HttpResponse(null, { status: 401 })
const signedOutText = 'You are signed out. Sign in again.'
const changeLostText = 'Your last change is not saved.'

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
    save.answer(expired())
    await act(() => saved)
    expect(warning()).toBe(signedOutText + changeLostText)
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
    await heading('Gatherings')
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
