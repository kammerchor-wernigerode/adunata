// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentSessionMockHandler, getLegalLinksMockHandler } from '@/api/generated/api.msw'
import type { Member } from '@/api/generated/model'
import { notAcceptedInForm, withoutReason } from '@/testing/answers'
import { pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { openSelect } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const ada: Member = {
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  mail: 'ada@example.org',
  language: 'en',
  active: true,
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

function signedOut() {
  server.use(
    getLegalLinksMockHandler({}),
    http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
  )
}

function description(element: HTMLElement) {
  const ids = element.getAttribute('aria-describedby')!.split(' ')
  return ids.map((id) => document.getElementById(id)?.textContent).join(' ')
}

describe('sign-in page', () => {
  it('sends a link and confirms without naming the account', async () => {
    signedOut()
    let requested = ''
    server.use(
      http.post('*/api/sign-in-requests', async ({ request }) => {
        requested = ((await request.json()) as { mail: string }).mail
        return new HttpResponse(null, { status: 202 })
      }),
    )
    const { container } = renderApp('/sign-in')
    const request = await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(request.closest('section')?.contains(screen.getByLabelText('Mail address'))).toBe(true)
    expect(screen.getByText('You get a link by mail. You need no password.')).toBeTruthy()
    const address = screen.getByLabelText<HTMLInputElement>('Mail address')
    expect([address.ariaRequired, address.required, address.ariaInvalid]).toEqual(['true', false, null])
    await userEvent.type(screen.getByLabelText('Mail address'), 'ada@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    const sent = await screen.findByRole('heading', { level: 1, name: 'Check your inbox' })
    expect(document.activeElement).toBe(sent)
    expect(sent.closest('section')?.textContent).toContain('If this address belongs to an organizer, a sign-in link is on its way. It works once within one hour. Open it on the device you want to work on.')
    expect(screen.queryByLabelText('Mail address')).toBeNull()
    expect(requested).toBe('ada@example.org')
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Enter another address' }))
    const mail = await screen.findByLabelText<HTMLInputElement>('Mail address')
    expect(mail.value).toBe('ada@example.org')
    await waitFor(() => expect(document.activeElement).toBe(mail))
  })

  it.each(['/sign-in', '/members'])('sends an address the browser filled in with Enter alone after opening %s', async (path) => {
    signedOut()
    server.use(http.post('*/api/sign-in-requests', () => new HttpResponse(null, { status: 202 })))
    renderApp(path)
    const mail = await screen.findByLabelText('Mail address')
    await waitFor(() => expect(document.activeElement).toBe(mail))
    expect(description(mail)).toBe('Sign in You get a link by mail. You need no password.')
    fireEvent.change(mail, { target: { value: 'ada@example.org' } })
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your inbox' })).toBeTruthy()
  })

  it('shows the same sent state for an address that belongs to no organizer', async () => {
    signedOut()
    server.use(http.post('*/api/sign-in-requests', () => new HttpResponse(null, { status: 202 })))
    renderApp('/sign-in')
    await userEvent.type(await screen.findByLabelText('Mail address'), 'nobody@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your inbox' })).toBeTruthy()
  })

  it.each([
    ['an invisible character', 'ada@example.org\u200b', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['nothing after the name', 'ada', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a comma in the domain', 'ada@example,org', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a full-width comma in the domain', 'ada@example，org', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a full-width bracket after the domain', 'ada@example.org）', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['an ellipsis after the domain', 'ada@example.org…', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a second at sign', 'ada@@example.org', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['an empty part of the domain', 'ada@example..org', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a dot at the end', 'ada@example.org.', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a hyphen at the end of a domain label outside ASCII', 'ada@bücher-.example', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a hyphen at the start of a domain label outside ASCII', 'ada@-bücher.example', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a hyphen at the end of a domain outside ASCII', 'ada@example.bücher-', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['angle brackets', '<ada@example.org>', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['a typographic quote before the name', '„ada@example.org', 'This mail address is incomplete. Enter an address such as name@example.org.'],
    ['white space alone', '\u00a0', 'Fill in this field.'],
    ['an empty field', '', 'Fill in this field.'],
  ])('refuses %s at the field without a request until the address changes', async (_, address, message) => {
    signedOut()
    let requests = 0
    server.use(
      http.post('*/api/sign-in-requests', () => {
        requests += 1
        return new HttpResponse(null, { status: 202 })
      }),
    )
    const { container } = renderApp('/sign-in')
    const mail = await screen.findByLabelText('Mail address')
    if (address) fireEvent.change(mail, { target: { value: address } })
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    expect(await screen.findByText(message)).toBeTruthy()
    expect(description(mail)).toContain(message)
    expect(mail.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(mail)
    expect(await violations(container)).toEqual([])
    await userEvent.type(mail, 'a')
    expect(screen.queryByText(message)).toBeNull()
    expect(mail.hasAttribute('aria-invalid')).toBe(false)
    expect(requests).toBe(0)
  })

  it('sends an address with letters outside ASCII without the white space around it', async () => {
    signedOut()
    let requested = ''
    server.use(
      http.post('*/api/sign-in-requests', async ({ request }) => {
        requested = ((await request.json()) as { mail: string }).mail
        return new HttpResponse(null, { status: 202 })
      }),
    )
    renderApp('/sign-in')
    fireEvent.change(await screen.findByLabelText('Mail address'), { target: { value: 'ädä@bücher-laden.example\u00a0' } })
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    await screen.findByRole('heading', { level: 1, name: 'Check your inbox' })
    expect(requested).toBe('ädä@bücher-laden.example')
  })

  it('sends an address with an international domain in a supported browser without URL.canParse', async () => {
    signedOut()
    server.use(http.post('*/api/sign-in-requests', () => new HttpResponse(null, { status: 202 })))
    renderApp('/sign-in')
    const mail = await screen.findByLabelText('Mail address')
    vi.stubGlobal('URL', class extends URL {
      static override canParse = () => false
    })
    fireEvent.change(mail, { target: { value: 'ada@bücher.example' } })
    await userEvent.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    expect(mail.hasAttribute('aria-invalid')).toBe(false)
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your inbox' })).toBeTruthy()
  })

  it('names the mail field the same on every way to the page, so the browser offers an address entered before', async () => {
    signedOut()
    renderApp('/sign-in')
    expect((await screen.findByLabelText<HTMLInputElement>('Mail address')).name).toBe('email')
  })

  it('names a failure of sending in an error alert below the button and keeps the focus in the form', async () => {
    signedOut()
    silenceProvokedErrors('fetch failed')
    server.use(http.post('*/api/sign-in-requests', () => HttpResponse.error()))
    const { container } = renderApp('/sign-in')
    const mail = await screen.findByLabelText('Mail address')
    await userEvent.type(mail, 'ada@example.org{Enter}')
    const alert = within(screen.getByRole('main')).getByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(alert.querySelector('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('button', { name: 'Send sign-in link' }).compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(document.activeElement).toBe(mail)
    expect(await violations(container)).toEqual([])
  })

  it('asks to note the address after a refusal without a reason', async () => {
    signedOut()
    server.use(http.post('*/api/sign-in-requests', withoutReason))
    renderApp('/sign-in')
    await userEvent.type(await screen.findByLabelText('Mail address'), 'ada@example.org{Enter}')
    expect(await screen.findByText(notAcceptedInForm)).toBeTruthy()
  })

  it('returns the focus to "Send sign-in link" after a failed request', async () => {
    signedOut()
    server.use(http.post('*/api/sign-in-requests', () => new HttpResponse(null, { status: 500 })))
    renderApp('/sign-in')
    await userEvent.type(await screen.findByLabelText('Mail address'), 'ada@example.org')
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send sign-in link' })
    await pressWithFocusOnBody(send)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
  })

  it('leaves the focus in the mail field when the person moved there while the request ran', async () => {
    signedOut()
    const answers: ((response: Response) => void)[] = []
    server.use(http.post('*/api/sign-in-requests', () => new Promise<Response>((resolve) => answers.push(resolve))))
    renderApp('/sign-in')
    const mail = await screen.findByLabelText('Mail address')
    await userEvent.type(mail, 'ada@example.org')
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send sign-in link' })
    await userEvent.click(send)
    await waitFor(() => expect(answers).toHaveLength(1))
    await userEvent.click(mail)
    answers[0]!(new HttpResponse(null, { status: 500 }))
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(send)).toBe(false))
    expect(document.activeElement).toBe(mail)
  })

  it('marks the entry English of the language switcher with its language', async () => {
    signedOut()
    renderApp('/sign-in')
    const switcher = await screen.findByLabelText('Language')
    expect((await openSelect(switcher)).getByRole('option', { name: 'English' }).getAttribute('lang')).toBe('en')
  })

  it('offers a new link when the link was used or has expired', async () => {
    signedOut()
    let authorization = ''
    server.use(
      http.post('*/api/sessions', ({ request }) => {
        authorization = request.headers.get('authorization') ?? ''
        return new HttpResponse(null, { status: 401 })
      }),
    )
    window.history.replaceState(null, '', '/sign-in#abc123')
    const { container } = renderApp('/sign-in')
    const confirm = await screen.findByRole('heading', { level: 1, name: 'Confirm sign-in' })
    expect(confirm.closest('section')?.contains(screen.getByRole('button', { name: 'Sign in' }))).toBe(true)
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    const expired = await screen.findByRole('heading', { level: 1, name: 'This link no longer works' })
    await waitFor(() => expect(document.activeElement).toBe(expired))
    expect(expired.closest('section')?.textContent).toContain('It was already used or has expired. A link works once within one hour.')
    expect(authorization).toBe('Bearer abc123')
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Request a new link' }))
    const request = await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    await waitFor(() => expect(document.activeElement).toBe(request))
    expect(screen.getByLabelText('Mail address')).toBeTruthy()
  })

  it('names a failure of confirming in an error alert', async () => {
    signedOut()
    silenceProvokedErrors('fetch failed')
    server.use(http.post('*/api/sessions', () => HttpResponse.error()))
    window.history.replaceState(null, '', '/sign-in#abc123')
    renderApp('/sign-in')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    const alert = within(screen.getByRole('main')).getByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(alert.querySelector('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
  })

  it('returns the focus to "Sign in" after a failed confirmation', async () => {
    signedOut()
    server.use(http.post('*/api/sessions', () => new HttpResponse(null, { status: 500 })))
    window.history.replaceState(null, '', '/sign-in#abc123')
    renderApp('/sign-in')
    const confirm = await screen.findByRole<HTMLButtonElement>('button', { name: 'Sign in' })
    await pressWithFocusOnBody(confirm)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(confirm)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(confirm))
  })

  it('sends a visitor without a session from an organizer page to the sign-in page', async () => {
    signedOut()
    const { router } = renderApp('/members')
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('sends an organizer whose session ended while a page was open to the sign-in page', async () => {
    let expired = false
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler(ada),
      http.get('*/api/members', () => (expired ? new HttpResponse(null, { status: 401 }) : HttpResponse.json([ada]))),
      http.get('*/api/organizers', () => HttpResponse.json([])),
      http.get('*/api/sections', () => HttpResponse.json([])),
    )
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    expired = true
    await act(() => router.options.context.queryClient.refetchQueries())
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('hides the organizer navigation after signing out', async () => {
    wideContainers()
    let signedIn = true
    server.use(
      getLegalLinksMockHandler({}),
      http.get('*/api/session', () => (signedIn ? HttpResponse.json(ada) : new HttpResponse(null, { status: 401 }))),
      http.delete('*/api/session', () => {
        signedIn = false
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/api/members', () => HttpResponse.json([ada])),
      http.get('*/api/organizers', () => HttpResponse.json([])),
      http.get('*/api/sections', () => HttpResponse.json([])),
    )
    const { router } = renderApp('/members')
    await userEvent.click(await screen.findByRole('button', { name: 'Account of Ada Lovelace' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(router.state.location.pathname).toBe('/sign-in')
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeNull())
    expect(screen.queryByRole('button', { name: /^Account of/ })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Mail address')))
  })

  it('signs in with a link and shows the organizer navigation', async () => {
    wideContainers()
    let signedIn = false
    server.use(
      getLegalLinksMockHandler({}),
      http.get('*/api/session', () => (signedIn ? HttpResponse.json(ada) : new HttpResponse(null, { status: 401 }))),
      http.post('*/api/sessions', () => {
        signedIn = true
        return HttpResponse.json(ada, { status: 201 })
      }),
      http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })),
    )
    window.location.hash = 'abc123'
    const { router } = renderApp('/sign-in')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(router.state.location.pathname).toBe('/gatherings')
    expect(await screen.findByRole('navigation', { name: 'Main navigation' })).toBeTruthy()
  })

  it('signs in with Enter right after the link opens, but not by opening it', async () => {
    signedOut()
    let confirmations = 0
    server.use(
      http.post('*/api/sessions', () => {
        confirmations += 1
        return new HttpResponse(null, { status: 401 })
      }),
    )
    window.history.replaceState(null, '', '/sign-in#abc123')
    renderApp('/sign-in')
    const confirm = await screen.findByRole('button', { name: 'Sign in' })
    await waitFor(() => expect(document.activeElement).toBe(confirm))
    expect(description(confirm)).toMatch(/^Confirm sign-in ./)
    expect(confirmations).toBe(0)
    await userEvent.keyboard('{Enter}')
    await screen.findByRole('heading', { level: 1, name: 'This link no longer works' })
    expect(confirmations).toBe(1)
  })

  it('focuses "Sign in" when an organizer returns to an unconfirmed link from another page', async () => {
    server.use(
      getLegalLinksMockHandler({}),
      getCurrentSessionMockHandler(ada),
      http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })),
    )
    window.location.hash = 'abc123'
    const { router } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await act(() => router.navigate({ to: '/sign-in' }))
    const confirm = await screen.findByRole('button', { name: 'Sign in' })
    await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe('/sign-in'))
    await waitFor(() => expect(document.activeElement).toBe(confirm))
  })

  it('follows a sign-in link opened while the page is open', async () => {
    signedOut()
    renderApp('/sign-in')
    expect(await screen.findByLabelText('Mail address')).toBeTruthy()
    window.location.hash = 'abc123'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    const confirm = await screen.findByRole('button', { name: 'Sign in' })
    await waitFor(() => expect(document.activeElement).toBe(confirm))
  })

  it('forgets an invalid link when a new one opens in the same tab', async () => {
    signedOut()
    server.use(http.post('*/api/sessions', () => new HttpResponse(null, { status: 401 })))
    window.history.replaceState(null, '', '/sign-in#old')
    renderApp('/sign-in')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'This link no longer works' })).toBeTruthy()
    window.location.hash = 'new'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
    expect(within(screen.getByRole('main')).getByRole('alert').textContent).toBe('')
  })
})

describe('sign of a running request', () => {
  showSignsAtOnce()

  it('shows on "Send sign-in link" while the link is requested', async () => {
    signedOut()
    const request = heldRequest('*/api/sign-in-requests', 'post')
    server.use(request.handler)
    renderApp('/sign-in')
    await userEvent.type(await screen.findByLabelText('Mail address'), 'ada@example.org')
    const send = screen.getByRole('button', { name: 'Send sign-in link' })
    await userEvent.click(send)
    await waitFor(() => expect(spinningControls()).toEqual([send]))
    expect(send.nextElementSibling?.textContent).toBe('Sending …')
    expect(document.activeElement).toBe(send)
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
  })

  it('shows on "Sign in" while the link is redeemed', async () => {
    signedOut()
    const request = heldRequest('*/api/sessions', 'post')
    server.use(request.handler)
    window.history.replaceState(null, '', '/sign-in#abc123')
    renderApp('/sign-in')
    const confirm = await screen.findByRole('button', { name: 'Sign in' })
    await userEvent.click(confirm)
    await waitFor(() => expect(spinningControls()).toEqual([confirm]))
    expect(confirm.nextElementSibling?.textContent).toBe('Signing in …')
    expect(document.activeElement).toBe(confirm)
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
  })
})
