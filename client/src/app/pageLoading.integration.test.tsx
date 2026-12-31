// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpHandler } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getCurrentSessionQueryKey, getGetGatheringQueryKey, getLegalLinksQueryKey, getListGatheringsQueryKey, getListMembersQueryKey, getListSectionsQueryKey } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListOrganizersMockHandler, getListProjectsMockHandler, getListSectionsMockHandler, getReadSettingsMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { resultRendered } from '@/lib/resultRendered'
import { failure, gone } from '@/testing/answers'
import { renderApp, silenceProvokedErrors } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { lastStateWarnings, retryIn, warningAbovePage } from '@/testing/lastState'
import { isLocked } from '@/testing/signs'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const missing = 'This page does not exist'
const notLoading = 'The page is not loading right now'
const noAnswer = 'The server did not answer. Try again in a moment.'

function serve(...handlers: HttpHandler[]) {
  server.use(
    ...handlers,
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getListMembersMockHandler([ada]),
    getListOrganizersMockHandler([ada.id]),
    getListSectionsMockHandler([]),
    getListProjectsMockHandler([]),
    getReadSettingsMockHandler({ settings: [], mailPasswordSet: true }),
  )
}

function goOffline() {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  act(() => void window.dispatchEvent(new Event('offline')))
  onTestFinished(() => {
    online.mockRestore()
    window.dispatchEvent(new Event('online'))
  })
}

describe('request for data that fails', () => {
  it('shows its failure after one request when no answer comes', async () => {
    serve(http.get('*/api/members', () => HttpResponse.error()))
    const requests = recordRequests(server)
    renderApp('/members')
    expect(await screen.findByText(noAnswer)).toBeTruthy()
    expect(requests.filter((request) => request === 'GET /api/members')).toHaveLength(1)
  })

  it('goes out and fails at once while the device is offline', async () => {
    silenceProvokedErrors('fetch failed')
    serve(http.get('*/api/members/1', () => HttpResponse.error()), http.get('*/api/gatherings/5', () => HttpResponse.error()))
    const { router } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    goOffline()
    act(() => void router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    expect(await screen.findByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
  })

  it('keeps its alert while "Try again" runs', async () => {
    serve(http.get('*/api/gatherings', failure))
    renderApp('/gatherings')
    const retry = await screen.findByRole<HTMLButtonElement>('button', { name: 'Try again' })
    const gatherings = heldRequest('*/api/gatherings')
    server.use(gatherings.handler)
    await userEvent.click(retry)
    await gatherings.asked()
    await act(resultRendered)
    expect(retry.isConnected && isLocked(retry)).toBe(true)
    gatherings.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    await waitFor(() => expect(screen.queryByText(noAnswer)).toBeNull())
  })

  it('keeps a list that shows with the warning about the last state until a later load works on its own', async () => {
    serve()
    const { queryClient } = renderApp('/members')
    const link = await screen.findByRole('link', { name: /Ada Lovelace/ })
    link.focus()
    server.use(http.get('*/api/members', failure))
    void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    const warning = await warningAbovePage()
    expect(retryIn(warning)).toBeTruthy()
    expect(screen.queryByText(noAnswer)).toBeNull()
    expect(document.activeElement).toBe(link)
    server.use(getListMembersMockHandler([ada]))
    void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    await waitFor(() => expect(lastStateWarnings()).toEqual([]))
    expect(link.isConnected).toBe(true)
    expect(document.activeElement).toBe(link)
  })

  it('shows no sign while data load again on their own', async () => {
    serve()
    const { queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    const main = screen.getByRole('main')
    const before = main.innerHTML
    const clock = stopClock()
    void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    await members.asked()
    await clock.pass(1000)
    expect(main.innerHTML).toBe(before)
    members.answer(HttpResponse.json([ada]))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
  })

  it('locks "Try again" of the warning during a retry that fails and gives it the focus afterwards', async () => {
    serve()
    const { queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    server.use(http.get('*/api/members', failure))
    void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    const warning = await warningAbovePage()
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    await userEvent.click(retryIn(warning))
    await members.asked()
    await act(resultRendered)
    expect(warning.isConnected && isLocked(retryIn(warning))).toBe(true)
    members.answer(failure())
    await waitFor(() => expect(isLocked(retryIn(warning))).toBe(false))
    expect(warning.isConnected).toBe(true)
    expect(document.activeElement).toBe(retryIn(warning))
  })
})

describe('legal links', () => {
  it('load without a press after their request got no answer once', async () => {
    serve(http.get('*/api/legal-links', () => HttpResponse.error(), { once: true }), getLegalLinksMockHandler({ imprintUrl: 'https://choir.example/imprint' }))
    const clock = stopClock()
    renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    expect(screen.queryByRole('link', { name: 'Imprint' })).toBeNull()
    await clock.pass(1000)
    expect(await screen.findByRole('link', { name: 'Imprint' })).toBeTruthy()
  })
})

describe('request of a link before the press', () => {
  it('leaves a settings form with its input when it fails', async () => {
    serve(getReadSettingsMockHandler({ settings: [{ key: 'ensemble.name', value: 'Choir', locked: false, source: 'saved' }] as never, mailPasswordSet: true }))
    renderApp('/settings/ensemble')
    const [name] = await screen.findAllByRole<HTMLInputElement>('textbox')
    await userEvent.type(name!, ' of the town')
    const typed = name!.value
    const requests = recordRequests(server)
    server.use(http.get('*/api/settings', failure))
    await userEvent.hover(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(requests).toContain('GET /api/settings'))
    await act(resultRendered)
    expect(screen.queryByText(noAnswer)).toBeNull()
    expect(screen.getAllByRole<HTMLInputElement>('textbox')[0]!.value).toBe(typed)
  })

  it('leaves an open form with its input when the session has ended', async () => {
    serve(getReadSettingsMockHandler({ settings: [{ key: 'ensemble.name', value: 'Choir', locked: false, source: 'saved' }] as never, mailPasswordSet: true }))
    const { router, queryClient } = renderApp('/settings/ensemble')
    const [name] = await screen.findAllByRole<HTMLInputElement>('textbox')
    await userEvent.type(name!, ' of the town')
    const typed = name!.value
    const requests = recordRequests(server)
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    await userEvent.hover(cancel)
    await waitFor(() => expect(requests).toContain('GET /api/session'))
    await act(resultRendered)
    expect(router.state.location.pathname).toBe('/settings/ensemble')
    expect(name!.isConnected && name!.value).toBe(typed)
    await userEvent.click(cancel)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })

  it('leads to the sign-in page when a press on the same page with another search joins it and the session has ended', async () => {
    serve(getListSectionsMockHandler([{ id: 1, name: 'Soprano' }]))
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    const session = heldRequest('*/api/session')
    server.use(session.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    act(() => void router.preloadRoute({ to: '/members', search: { sections: 'none' } }))
    await session.asked()
    act(() => void router.navigate({ to: '/members', search: { sections: 'none' } }))
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    session.answer(new HttpResponse(null, { status: 401 }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })

  it('leads to the sign-in page when a second press with another search joins it while the page still loads', async () => {
    serve()
    const { router, queryClient } = renderApp('/settings')
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    act(() => void router.navigate({ to: '/members' }))
    await members.asked()
    const session = heldRequest('*/api/session')
    server.use(session.handler)
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    act(() => void router.preloadRoute({ to: '/members', search: { sections: 'none' } }))
    await session.asked()
    act(() => void router.navigate({ to: '/members', search: { sections: 'none' } }))
    session.answer(new HttpResponse(null, { status: 401 }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
    expect(session.count()).toBe(1)
  })

  it('leads to the sign-in page after a press on another link when the session has ended', async () => {
    serve()
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    const gatherings = heldRequest('*/api/gatherings')
    const settings = heldRequest('*/api/settings')
    server.use(gatherings.handler, settings.handler)
    const preload = act(() => router.preloadRoute({ to: '/gatherings' }))
    await gatherings.asked()
    act(() => void router.navigate({ to: '/settings' }))
    await settings.asked()
    gatherings.answer(new HttpResponse(null, { status: 401 }))
    await preload
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })

  it('leads to the sign-in page after "Try again" when the session has ended', async () => {
    serve(http.get('*/api/sections', failure))
    const { router } = renderApp('/settings')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const gatherings = heldRequest('*/api/gatherings')
    server.use(gatherings.handler)
    const preload = act(() => router.preloadRoute({ to: '/gatherings' }))
    await gatherings.asked()
    await userEvent.click(retry)
    gatherings.answer(new HttpResponse(null, { status: 401 }))
    await preload
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })

  it('leaves the alert of the open page while it asks for the same data again', async () => {
    serve(http.get('*/api/sections', failure))
    const { router } = renderApp('/settings')
    await screen.findByText(noAnswer)
    const sections = heldRequest('*/api/sections')
    server.use(sections.handler)
    const preload = act(() => router.preloadRoute({ to: '/members' }))
    await sections.asked()
    await act(resultRendered)
    expect(screen.getByText(noAnswer)).toBeTruthy()
    sections.answer(failure())
    await preload
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('opens a form only with the values that the press loads', async () => {
    serve()
    const { router, queryClient } = renderApp('/members')
    const link = await screen.findByRole('link', { name: /Ada Lovelace/ })
    await act(() => router.preloadRoute({ to: '/members/$memberId', params: { memberId: '1' } }))
    await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey(), refetchType: 'none' })
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    await userEvent.click(link)
    await members.asked()
    await act(resultRendered)
    expect(screen.queryByLabelText('Last name')).toBeNull()
    members.answer(HttpResponse.json([{ ...ada, lastName: 'Byron' }]))
    expect((await screen.findByLabelText<HTMLInputElement>('Last name')).value).toBe('Byron')
  })

  it('keeps the shown page until the press has its data when it failed before', async () => {
    serve(http.get('*/api/gatherings', failure))
    const { queryClient } = renderApp('/gatherings/new')
    const link = await screen.findByRole('link', { name: 'Gatherings' })
    await userEvent.hover(link)
    await waitFor(() => expect(queryClient.getQueryState(getListGatheringsQueryKey())?.status).toBe('error'))
    const gatherings = heldRequest('*/api/gatherings')
    server.use(gatherings.handler)
    await userEvent.click(link)
    await gatherings.asked()
    await act(resultRendered)
    expect(screen.getByRole('heading', { level: 1, name: 'Create gathering' })).toBeTruthy()
    gatherings.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
  })
})

describe('another attempt at a page that did not load', () => {
  it('keeps the notice through a second press after the first one failed', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(http.get('*/api/members', failure))
    renderApp('/members/1')
    const retry = await screen.findByRole<HTMLButtonElement>('button', { name: 'Try again' })
    await userEvent.click(retry)
    await waitFor(() => expect(isLocked(retry)).toBe(false))
    const members = heldRequest('*/api/members')
    server.use(members.handler)
    await userEvent.click(retry)
    await members.asked()
    await act(resultRendered)
    expect(retry.isConnected && isLocked(retry)).toBe(true)
    expect(screen.getByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
    members.answer(HttpResponse.json([ada]))
    expect(await screen.findByLabelText('Last name')).toBeTruthy()
  })

  it('brings back the legal links that failed with the page', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(http.get('*/api/gatherings/5', failure), http.get('*/api/legal-links', () => HttpResponse.error()))
    const clock = stopClock()
    const { queryClient } = renderApp('/gatherings/5')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    for (const pause of [1000, 2000, 4000]) {
      await waitFor(() => expect(queryClient.getQueryState(getLegalLinksQueryKey())?.fetchStatus).toBe('fetching'))
      await act(resultRendered)
      await clock.pass(pause)
    }
    await waitFor(() => expect(queryClient.getQueryState(getLegalLinksQueryKey())?.status).toBe('error'))
    server.use(getLegalLinksMockHandler({ imprintUrl: 'https://choir.example/imprint' }), http.get('*/api/gatherings/5', gone))
    await userEvent.click(retry)
    expect(await screen.findByRole('link', { name: 'Imprint' })).toBeTruthy()
  })

  it('leaves a page opened in the meantime with its own clock', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(http.get('*/api/gatherings/5', failure))
    const { router, queryClient } = renderApp('/gatherings/5')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const [session, opened] = [heldRequest('*/api/session'), heldRequest('*/api/gatherings/6')]
    server.use(session.handler, opened.handler, http.get('*/api/gatherings/5', gone))
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    const clock = stopClock()
    act(() => retry.click())
    await session.asked()
    act(() => void router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '6' } }))
    session.answer(HttpResponse.json(ada))
    await opened.asked()
    await waitFor(() => expect(queryClient.getQueryState(getGetGatheringQueryKey(5))?.status).toBe('success'))
    await act(resultRendered)
    await clock.pass(1030)
    await waitFor(() => expect(document.querySelector('[data-slot="skeleton-frame"]')).toBeTruthy())
  })

  it('opens the page although a record missing on an earlier page fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    let failing = true
    serve(
      http.get('*/api/gatherings/5', () => (failing ? failure() : gone())),
      http.get('*/api/gatherings/6', gone, { once: true }),
      http.get('*/api/gatherings/6', failure),
    )
    const { router } = renderApp('/gatherings/6')
    await screen.findByRole('heading', { level: 1, name: missing })
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    failing = false
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: missing })).toBeTruthy()
  })

  it('keeps good data whose last reload failed', async () => {
    silenceProvokedErrors('The API answered with status 500')
    let failing = true
    serve(http.get('*/api/gatherings/5', () => (failing ? failure() : gone())))
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    server.use(http.get('*/api/sections', failure))
    await act(() => queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() }))
    const sections = queryClient.getQueryData(getListSectionsQueryKey())
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '5' } }))
    failing = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: missing })).toBeTruthy()
    expect(sections).toBeDefined()
    expect(queryClient.getQueryData(getListSectionsQueryKey())).toBe(sections)
  })
})

describe('session that answers with status 404', () => {
  it('lets "Try again" ask for it once more', async () => {
    silenceProvokedErrors('The API answered with status 404')
    serve()
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    server.use(http.get('*/api/session', gone))
    await queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey(), refetchType: 'none' })
    await act(() => router.navigate({ to: '/gatherings' }))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    server.use(getCurrentSessionMockHandler(ada))
    await userEvent.click(retry)
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
  })
})
