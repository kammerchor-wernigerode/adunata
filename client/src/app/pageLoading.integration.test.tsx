// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpHandler } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getListMembersQueryKey, getListSectionsQueryKey } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListOrganizersMockHandler, getListProjectsMockHandler, getListSectionsMockHandler, getReadSettingsMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { failure, gone } from '@/testing/answers'
import { renderApp, silenceProvokedErrors } from '@/testing/app'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const notLoading = 'The page is not loading right now'
const noAnswer = 'Adunata did not answer. Try again in a moment.'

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

  it('fails the form of a member that has never had the sections it offers', async () => {
    silenceProvokedErrors('The API answered with status 500')
    serve(http.get('*/api/sections', failure))
    renderApp('/members/1')
    expect(await screen.findByRole('heading', { level: 1, name: notLoading })).toBeTruthy()
  })

  it('replaces a list that shows by its alert', async () => {
    serve()
    const { queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: /Ada Lovelace/ })
    server.use(http.get('*/api/members', failure))
    await act(() => queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() }))
    expect(await screen.findByText(noAnswer)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Ada Lovelace/ })).toBeNull()
  })
})

describe('another attempt at a page that did not load', () => {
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
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(sections).toBeDefined()
    expect(queryClient.getQueryData(getListSectionsQueryKey())).toBe(sections)
  })
})

describe('gathering that does not exist', () => {
  it.each(['', '/edit', '/invite', '/line-up', '/invitations/40'])('leads from /gatherings/5%s to the gathering list', async (page) => {
    serve(http.get('*/api/gatherings/5', gone), http.get('*/api/gatherings/5/*', gone))
    const { router } = renderApp(`/gatherings/5${page}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })
})
