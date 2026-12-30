// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { gone } from '@/testing/answers'
import { renderApp, silenceProvokedErrors } from '@/testing/app'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }
const signedIn = getCurrentSessionMockHandler(ada)
const signedOut = http.get('*/api/session', () => new HttpResponse(null, { status: 401 }))
const noInvitation = [
  http.get('*/api/invitation', () => new HttpResponse(null, { status: 404 })),
  http.get('*/api/project', () => new HttpResponse(null, { status: 404 })),
]
const missing = 'This page does not exist'
const notLoading = 'The page is not loading right now'

afterEach(() => window.history.replaceState(null, '', '/'))

function serve(...handlers: Parameters<typeof server.use>) {
  server.use(
    ...handlers,
    getLegalLinksMockHandler({ privacyUrl: 'https://choir.example.org/privacy' }),
    http.get('*/api/members', () => HttpResponse.json([ada])),
    http.get('*/api/sections', () => HttpResponse.json([])),
    http.get('*/api/organizers', () => HttpResponse.json([1])),
    http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })),
    http.get('*/api/projects', () => HttpResponse.json([])),
  )
}

async function expectFrame(width: 'max-w-frame' | 'max-w-reading') {
  const footer = await screen.findByRole('contentinfo')
  const rows: Element[] = [screen.getByRole('main'), footer]
  if (width === 'max-w-reading') rows.push(screen.getByRole('banner').firstElementChild!)
  for (const row of rows) expect([...row.classList].filter((name) => name.startsWith('max-w-'))).toEqual([width])
}

function expectNoNavigation() {
  expect(screen.queryByRole('link', { name: 'Skip to main content' })).toBeNull()
  expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Account of/ })).toBeNull()
}

function frameParts() {
  return ['banner', 'main', 'contentinfo'].map((role) => screen.getByRole(role))
}

function headingInSection() {
  return screen.getByRole('heading', { level: 1 }).closest('section') !== null
}

function linkInMain(name: string) {
  return within(screen.getByRole('main')).getByRole('link', { name })
}

describe('frame of an area', () => {
  it.each(['/members', '/no/such/page'])('stays away from %s until the session is known and is then the one of the organizer area', async (path) => {
    const session = heldRequest('*/api/session')
    serve(session.handler)
    renderApp(path)
    await session.asked()
    for (const role of ['banner', 'main', 'contentinfo']) expect(screen.queryByRole(role)).toBeNull()
    session.answer(HttpResponse.json(ada))
    expect((await screen.findByRole('main')).className).toContain('max-w-frame')
    await expectFrame('max-w-frame')
  })

  it('is the narrow one on the sign-in page', async () => {
    serve(signedOut)
    renderApp('/sign-in')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
    await expectFrame('max-w-reading')
    expectNoNavigation()
  })

  it.each(['/invitation', '/project'])('is the narrow one on the personal link %s with a session and offers only the way to the gatherings', async (path) => {
    serve(signedIn, ...noInvitation)
    const { router } = renderApp(path)
    await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    await expectFrame('max-w-reading')
    expect(headingInSection()).toBe(true)
    expectNoNavigation()
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeTruthy()
    await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'To the gatherings' }))
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it.each(['/invitation', '/project'])('offers only the language on the personal link %s without a session', async (path) => {
    serve(signedOut, ...noInvitation)
    renderApp(path)
    await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    expectNoNavigation()
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeTruthy()
    expect(within(screen.getByRole('banner')).queryAllByRole('link')).toEqual([])
  })

  it.each([
    ['narrow', () => undefined],
    ['wide', () => void wideContainers()],
  ])('keeps its elements while the next page of the organizer area loads in the %s form', async (_, measure) => {
    measure()
    const members = heldRequest('*/api/members')
    serve(signedIn, members.handler)
    const { router } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await screen.findByRole('contentinfo')
    const before = frameParts()
    act(() => void router.navigate({ to: '/members' }))
    await members.asked()
    frameParts().forEach((part, index) => expect(part).toBe(before[index]))
    members.answer(HttpResponse.json([ada]))
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    frameParts().forEach((part, index) => expect(part).toBe(before[index]))
  })

  it('hands the focus to the main heading after a change to the other area', async () => {
    serve(signedIn, ...noInvitation)
    const { router } = renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    act(() => void router.navigate({ to: '/invitation' }))
    const invalid = await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    await waitFor(() => expect(document.activeElement).toBe(invalid))
    act(() => void router.navigate({ to: '/members' }))
    const members = await screen.findByRole('heading', { level: 1, name: 'Members' })
    await waitFor(() => expect(document.activeElement).toBe(members))
  })
})

describe('frame of the error page', () => {
  it('is the narrow one when the session does not load', async () => {
    silenceProvokedErrors('fetch failed')
    serve(http.get('*/api/session', () => HttpResponse.error()))
    renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await expectFrame('max-w-reading')
    expect(headingInSection()).toBe(true)
  })

  it('stays the narrow one when the session loads after the page has failed', async () => {
    silenceProvokedErrors('fetch failed')
    let requests = 0
    serve(http.get('*/api/session', () => (++requests === 1 ? HttpResponse.error() : HttpResponse.json(ada))))
    const { queryClient } = renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await act(() => queryClient.refetchQueries({ queryKey: sessionQueryOptions().queryKey }))
    await screen.findByRole('link', { name: 'To the gatherings' })
    await expectFrame('max-w-reading')
    expect(headingInSection()).toBe(true)
  })

  it.each([
    ['gets no answer', () => HttpResponse.error(), 'fetch failed'],
    ['is answered with a 500', () => new HttpResponse(null, { status: 500 }), 'The API answered with status 500'],
  ])('stays the wide one when a later check of the session %s, also after "Try again"', async (_name, failure, message) => {
    silenceProvokedErrors(message)
    serve(signedIn)
    const { router, queryClient } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    let checks = 0
    server.use(
      http.get('*/api/session', () => {
        checks++
        return failure()
      }),
    )
    await act(() => queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' }))
    act(() => void router.navigate({ to: '/members' }))
    await screen.findByRole('heading', { level: 1, name: notLoading })
    const beforeRetry = checks
    const frameBeforeRetry = frameParts()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(checks).toBeGreaterThan(beforeRetry))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Try again' }))).toBe(false))
    frameParts().forEach((part, index) => expect(part).toBe(frameBeforeRetry[index]))
    await expectFrame('max-w-frame')
    expect(headingInSection()).toBe(false)
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
  })

  it('is the wide one with the section in the narrow column for an organizer', async () => {
    silenceProvokedErrors('fetch failed')
    serve(signedIn, http.get('*/api/gatherings/1', () => HttpResponse.error()))
    renderApp('/gatherings/1')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await expectFrame('max-w-frame')
    expect(headingInSection()).toBe(false)
    expect(screen.getByRole('button', { name: 'Try again' }).closest('[data-column=narrow]')).toBeTruthy()
  })

  it('stays the narrow one with the heading in the section on a personal link with a session', async () => {
    silenceProvokedErrors('fetch failed')
    serve(signedIn, http.get('*/api/invitation', () => HttpResponse.error()))
    window.history.replaceState(null, '', `/#${'f'.repeat(64)}`)
    renderApp('/invitation')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await expectFrame('max-w-reading')
    expect(headingInSection()).toBe(true)
  })
})

describe('"Try again" on a personal link', () => {
  it('leads to the sign-in page when the session ended while the server was down', async () => {
    silenceProvokedErrors('fetch failed')
    serve(signedIn, http.get('*/api/invitation', () => HttpResponse.error()))
    window.history.replaceState(null, '', `/#${'f'.repeat(64)}`)
    const { router, queryClient } = renderApp('/invitation')
    await screen.findByRole('heading', { level: 1, name: notLoading })
    await screen.findByRole('link', { name: 'To the gatherings' })
    server.use(http.get('*/api/session', () => HttpResponse.error()))
    await act(() => queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey }))
    expect(screen.getByRole('link', { name: 'To the gatherings' })).toBeTruthy()
    server.use(signedOut, ...noInvitation)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(screen.queryByRole('link', { name: 'To the gatherings' })).toBeNull()
  })
})

describe('page for an unknown address', () => {
  const unknown = 'This page does not exist'
  const unknownPaths = ['/no/such/page', '/gatherings/5/no-such-page', '/sign-in/no-such-page']

  async function unknownHeading() {
    return screen.findByRole('heading', { level: 1, name: unknown })
  }

  it('stands still and asks for the session only once when the session does not load', async () => {
    silenceProvokedErrors('fetch failed')
    let requests = 0
    serve(http.get('*/api/session', () => (++requests < 6 ? HttpResponse.error() : HttpResponse.json(ada))))
    const { queryClient } = renderApp('/no/such/page')
    const main = await screen.findByRole('main')
    await unknownHeading()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(requests).toBe(1)
    expect(screen.getByRole('main')).toBe(main)
    expect(linkInMain('To the sign-in')).toBeTruthy()
    await expectFrame('max-w-reading')
  })

  it.each(unknownPaths)('shows %s in the frame of the organizer area with a session and leads to the gatherings', async (path) => {
    serve(signedIn)
    const requests = recordRequests(server)
    const { router } = renderApp(path)
    const heading = await unknownHeading()
    await waitFor(() => expect(document.activeElement).toBe(heading))
    await expectFrame('max-w-frame')
    expect(headingInSection()).toBe(false)
    expect(router.state.location.pathname).toBe(path)
    expect(document.title).toBe(`${unknown} · Adunata`)
    const link = linkInMain('To the gatherings')
    expect(link.getAttribute('aria-current')).toBeNull()
    expect(link.closest('[data-column=narrow] section')?.textContent).toContain('Check the address.')
    expect(requests.filter((request) => request.includes('/api/gatherings'))).toEqual([])
    await userEvent.click(link)
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it.each(unknownPaths)('shows %s in the narrow frame without a session and leads to the sign-in', async (path) => {
    serve(signedOut)
    const requests = recordRequests(server)
    const { router } = renderApp(path)
    const heading = await unknownHeading()
    await waitFor(() => expect(document.activeElement).toBe(heading))
    await expectFrame('max-w-reading')
    expect(headingInSection()).toBe(true)
    expectNoNavigation()
    expect(router.state.location.pathname).toBe(path)
    expect(requests.filter((request) => request.includes('/api/gatherings'))).toEqual([])
    const link = linkInMain('To the sign-in')
    expect(link.getAttribute('aria-current')).toBeNull()
    await userEvent.click(link)
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it.each([
    ['with', signedIn, 'Zu den Treffen'],
    ['without', signedOut, 'Zur Anmeldung'],
  ])('is German for a person who reads German %s a session', async (_name, session, link) => {
    serve(session)
    renderApp('/no/such/page', 'de')
    await screen.findByRole('heading', { level: 1, name: 'Diese Seite gibt es nicht' })
    expect(screen.getByText('Prüfe die Adresse.')).toBeTruthy()
    expect(linkInMain(link)).toBeTruthy()
  })

  it('gets the focus on its heading when an organizer comes back to it', async () => {
    serve(signedIn)
    const { router } = renderApp('/no/such/page')
    await unknownHeading()
    act(() => void router.navigate({ to: '/members' }))
    const members = await screen.findByRole('heading', { level: 1, name: 'Members' })
    await waitFor(() => expect(document.activeElement).toBe(members))
    act(() => router.history.back())
    const heading = await unknownHeading()
    await waitFor(() => expect(document.activeElement).toBe(heading))
  })

  it.each(['/no/such/page', '/gatherings/5/no-such-page', '/members/100/no-such-page', '/projects'])('marks no destination as current on %s', async (path) => {
    wideContainers()
    serve(signedIn)
    renderApp(path)
    await unknownHeading()
    const destinations = within(screen.getByRole('navigation', { name: 'Main navigation' })).getAllByRole('link')
    expect(destinations.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['Gatherings', null],
      ['Members', null],
      ['Settings', null],
    ])
  })
})

describe('page for a missing record', () => {
  const concert = { id: 5, title: 'Concert', projectIds: [], cancelled: false, ended: false }
  const oratorio = { id: 7, name: 'Weihnachtsoratorium', description: '' }

  function serveRecords() {
    serve(
      signedIn,
      http.get('*/api/gatherings/99', gone),
      http.get('*/api/gatherings/99/*', gone),
      http.get('*/api/projects/99', gone),
      http.get('*/api/projects/99/*', gone),
      http.get('*/api/projects/99/line-up/3', gone),
      http.get('*/api/gatherings/5', () => HttpResponse.json(concert)),
      http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [] })),
      http.get('*/api/projects/7', () => HttpResponse.json(oratorio)),
      http.get('*/api/projects/7/line-up/99', gone),
    )
  }

  const gathering = ['Perhaps the gathering was deleted.', 'To the gatherings', '/gatherings'] as const
  const project = ['Perhaps the project was deleted.', 'To the gatherings', '/gatherings'] as const

  it.each([
    ['/gatherings/99', ...gathering],
    ['/gatherings/99/edit', ...gathering],
    ['/gatherings/99/invite', ...gathering],
    ['/gatherings/99/line-up', ...gathering],
    ['/gatherings/99/invitations/3', ...gathering],
    ['/projects/99', ...project],
    ['/projects/99/edit', ...project],
    ['/projects/99/invite', ...project],
    ['/projects/99/line-up', ...project],
    ['/projects/99/members/3', ...project],
    ['/members/99', 'Perhaps the member was deleted.', 'To the members', '/members'],
    ['/settings/sections/99', 'Perhaps the section was deleted.', 'To the sections', '/settings/sections'],
    ['/gatherings/5/invitations/99', 'Perhaps the member no longer stands at this gathering.', 'To the gathering', '/gatherings/5'],
    ['/projects/7/members/99', 'Perhaps the member no longer takes part.', 'To the project', '/projects/7'],
  ])('keeps the address %s and names the record', async (path, sentence, link, target) => {
    serveRecords()
    const { router } = renderApp(path)
    const heading = await screen.findByRole('heading', { level: 1, name: missing })
    expect(linkInMain(link).closest('[data-column=narrow] section')?.textContent).toBe(`${sentence}${link}`)
    expect(linkInMain(link).getAttribute('href')).toBe(target)
    expect(router.state.location.pathname).toBe(path)
    await waitFor(() => expect(document.activeElement).toBe(heading))
    await waitFor(() => expect(document.title).toBe(`${missing} · Adunata`))
    await expectFrame('max-w-frame')
  })

  it('shows only the known pages above as breadcrumbs, all as links', async () => {
    wideContainers()
    serveRecords()
    renderApp('/settings/sections/99')
    await screen.findByRole('heading', { level: 1, name: missing })
    expect(breadcrumbs()).toEqual([
      ['Settings', '/settings'],
      ['Sections', '/settings/sections'],
    ])
  })
})
