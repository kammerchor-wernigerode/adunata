// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler, getListGatheringsMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer(...notFoundAheadOfGathering)

const ada: Member = {
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  mail: 'ada@example.org',
  language: 'en',
  active: true,
}

describe('page that does not load', () => {
  it('shows its heading inside the only section without navigation and loads the page again', async () => {
    silenceProvokedErrors('fetch failed')
    let answering = false
    server.use(
      getLegalLinksMockHandler({}),
      http.get('*/api/session', () => (answering ? new HttpResponse(null, { status: 401 }) : HttpResponse.error())),
    )
    const { container } = renderApp('/members')
    const heading = await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    const section = heading.closest('section')!
    expect(section).toBeTruthy()
    expect(within(section).getByRole('alert').textContent).toBe('The server did not answer. Try again in a moment.')
    expect(section.contains(screen.getByRole('button', { name: 'Try again' }))).toBe(true)
    expect(await violations(container)).toEqual([])
    answering = true
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })

  it('returns the focus to "Try again" when the page fails to load again', async () => {
    silenceProvokedErrors('fetch failed')
    server.use(getLegalLinksMockHandler({}), http.get('*/api/session', () => HttpResponse.error()))
    renderApp('/members')
    const retry = await screen.findByRole<HTMLButtonElement>('button', { name: 'Try again' })
    await pressWithFocusOnBody(retry)
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Try again' }))).toBe(false))
    expect(screen.getByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' })))
  })

  it('leaves the focus on a link the person moved to while the retry ran', async () => {
    wideContainers()
    silenceProvokedErrors('fetch failed')
    const answers: ((response: Response) => void)[] = []
    let holding = false
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler(ada),
      getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
      http.get('*/api/gatherings/1', () => (holding ? new Promise<Response>((resolve) => answers.push(resolve)) : HttpResponse.error())),
    )
    renderApp('/gatherings/1')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    holding = true
    await userEvent.click(retry)
    await waitFor(() => expect(answers).toHaveLength(1))
    const link = within(screen.getByRole('navigation', { name: 'Main navigation' })).getAllByRole('link')[0]!
    act(() => link.focus())
    answers[0]!(HttpResponse.error())
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Try again' }))).toBe(false))
    expect(document.activeElement).toBe(link)
  })

  it('shows its heading above the section on a page of an organizer', async () => {
    wideContainers()
    silenceProvokedErrors('fetch failed')
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler(ada),
      http.get('*/api/gatherings/1', () => HttpResponse.error()),
    )
    const { container } = renderApp('/gatherings/1')
    const heading = await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    expect(heading.closest('section')).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeTruthy()
    const alert = screen.getByText('The server did not answer. Try again in a moment.')
    expect(alert.getAttribute('role')).toBe('alert')
    expect(alert.closest('section')?.contains(screen.getByRole('button', { name: 'Try again' }))).toBe(true)
    expect(await violations(container)).toEqual([])
  })
})

describe('"Try again" on a page that did not load', () => {
  showSignsAtOnce()

  it('keeps the focus and shows the sign while the page loads again', async () => {
    silenceProvokedErrors('fetch failed')
    server.use(getLegalLinksMockHandler({}), http.get('*/api/session', () => HttpResponse.error()))
    renderApp('/members')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const session = heldRequest('*/api/session')
    server.use(session.handler)
    await userEvent.click(retry)
    await session.asked()
    await waitFor(() => expect(spinningControls()).toEqual([retry]))
    expect(isLocked(retry)).toBe(true)
    expect(document.activeElement).toBe(retry)
    session.answer(new HttpResponse(null, { status: 401 }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
  })
})

function messageOf(action: () => unknown): string {
  try {
    action()
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The action did not fail')
}

describe('request or fault', () => {
  it('calls an exception of the page a fault, in the frame that stood, and never blames the server', async () => {
    wideContainers()
    const unreadableList: { upcoming: string[] | null; past: []; projects: [] } = { upcoming: null, past: [], projects: [] }
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler(ada),
      http.get('*/api/members', () => HttpResponse.json([ada])),
      http.get('*/api/sections', () => HttpResponse.json([])),
      http.get('*/api/organizers', () => HttpResponse.json([])),
      http.get('*/api/gatherings', () => HttpResponse.json(unreadableList)),
    )
    const { router } = renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    silenceProvokedErrors(messageOf(() => unreadableList.upcoming!.length))
    act(() => void router.navigate({ to: '/gatherings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'This page cannot be shown' })).toBeTruthy()
    expect(screen.getByText('An error occurred. If it happens again, tell the operator.').getAttribute('role')).toBe('alert')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    expect(screen.queryByText(/The server did not answer/)).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBe(navigation)
  })

  it.each([
    ['no answer', () => HttpResponse.error(), 'fetch failed'],
    ['an answer the client cannot read', () => HttpResponse.text('<html>'), messageOf(() => JSON.parse('<html>'))],
  ])('calls %s a page that is not loading', async (_name, answer, message) => {
    silenceProvokedErrors(message)
    server.use(getLegalLinksMockHandler({}), getCurrentSessionMockHandler(ada), http.get('*/api/gatherings/1', answer))
    renderApp('/gatherings/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })
})
