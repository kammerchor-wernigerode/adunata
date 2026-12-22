// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getLegalLinksMockHandler } from '@/api/generated/api.msw'
import { EnglishLocalization } from '@/l10n/testing'
import { PageTitle } from '@/components/PageTitle'
import { RootLayout } from '@/components/RootLayout'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

function renderLayout(pathname = '/') {
  server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
  const root = createRootRoute({ component: RootLayout })
  const first = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <PageTitle title="Gatherings" />,
  })
  const second = createRoute({
    getParentRoute: () => root,
    path: '/members',
    component: () => <PageTitle title="Members" />,
  })
  const reading = createRoute({
    getParentRoute: () => root,
    path: '/invitation',
    staticData: { width: 'reading' },
    component: () => <PageTitle title="Rehearsal weekend" />,
  })
  const history = createMemoryHistory({ initialEntries: [pathname] })
  const router = createRouter({ routeTree: root.addChildren([first, second, reading]), history })
  const rendered = render(
    <QueryClientProvider client={new QueryClient()}>
      <EnglishLocalization>
        <RouterProvider router={router} />
      </EnglishLocalization>
    </QueryClientProvider>,
  )
  return { ...rendered, history }
}

/** The classes of the main area and of the inner row of the header, which carry the width of the page. */
function widths() {
  return [screen.getByRole('main').className, screen.getByRole('banner').firstElementChild?.className]
}

describe('root layout', () => {
  it('gives the response page the reading width in header and content', async () => {
    server.use(getLegalLinksMockHandler({}))
    renderLayout('/invitation')
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    for (const className of widths()) expect(className).toContain('max-w-reading')
  })

  it('gives the list of members the listing width in header and content', async () => {
    server.use(getLegalLinksMockHandler({}))
    renderLayout('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    for (const className of widths()) expect(className).toContain('max-w-listing')
  })

  it('links privacy notice and imprint when both addresses are set', async () => {
    server.use(
      getLegalLinksMockHandler({
        privacyUrl: 'https://choir.example.org/privacy',
        imprintUrl: 'https://choir.example.org/imprint',
      }),
    )
    const { container } = renderLayout()
    expect((await screen.findByRole('link', { name: 'Privacy notice' })).getAttribute('href')).toBe(
      'https://choir.example.org/privacy',
    )
    expect(screen.getByRole('link', { name: 'Imprint' }).getAttribute('href')).toBe('https://choir.example.org/imprint')
    const results = await axe.run(container)
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it('shows no such links when no address is set', async () => {
    server.use(getLegalLinksMockHandler({}))
    renderLayout()
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await waitFor(() => expect(screen.queryByRole('contentinfo')).toBeNull())
    expect(screen.queryByRole('link', { name: 'Privacy notice' })).toBeNull()
  })

  it('names the tab and moves focus to the main heading after a route change', async () => {
    server.use(getLegalLinksMockHandler({}))
    const { history } = renderLayout()
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await waitFor(() => expect(document.title).toBe('Gatherings · Adunata'))
    expect(within(screen.getByRole('banner')).getByText('Adunata').className).toContain('lowercase')
    act(() => history.push('/members'))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Members' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(document.title).toBe('Members · Adunata')
  })

  it('names the ensemble in header and tab when the operator set its name', async () => {
    server.use(getLegalLinksMockHandler({ ensembleName: 'Vocal Ensemble Lindenhall' }))
    renderLayout('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    await waitFor(() => expect(document.title).toBe('Members · Vocal Ensemble Lindenhall'))
    const banner = screen.getByRole('banner')
    expect(within(banner).getByText('Vocal Ensemble Lindenhall').className).not.toContain('lowercase')
    expect(banner.textContent).not.toContain('Adunata')
  })

  it('keeps the capital of an ensemble that bears the name of the product', async () => {
    server.use(getLegalLinksMockHandler({ ensembleName: 'Adunata' }))
    renderLayout('/members')
    const name = await within(await screen.findByRole('banner')).findByText('Adunata')
    expect(name.className).not.toContain('lowercase')
  })

  it('shows neither name while the instance has not answered', async () => {
    server.use(http.get('*/api/legal-links', () => new Promise<never>(() => {})))
    renderLayout('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(document.title).toBe('Members')
    expect(screen.getByRole('banner').textContent).not.toContain('Adunata')
  })

  it('shows the product name as soon as the request for the instance fails', async () => {
    server.use(http.get('*/api/legal-links', () => HttpResponse.error()))
    renderLayout('/members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    await waitFor(() => expect(document.title).toBe('Members · Adunata'), { timeout: 500 })
    expect(within(screen.getByRole('banner')).getByText('Adunata').className).toContain('lowercase')
  })
})
