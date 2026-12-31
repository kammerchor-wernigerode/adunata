import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, type RouterHistory, RouterProvider } from '@tanstack/react-router'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { expect, onTestFinished, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Locale } from '@/l10n/bundle'
import { TestLocalization } from '@/l10n/testing'
import { createQueryClient } from '@/lib/queryClient'
import { createAppRouter } from '@/router'
import { reloadStores } from './stores'

const renderedClients: QueryClient[] = []

/** Renders the whole client at a path or on a history, in English unless the test names a language, and against the API mocks of the test. Rendering again on the same history acts as a reload. */
export function renderApp(at: string | RouterHistory, locale: Locale = 'en') {
  reloadStores()
  const queryClient = createQueryClient()
  renderedClients.push(queryClient)
  const router = createAppRouter(queryClient, typeof at === 'string' ? createMemoryHistory({ initialEntries: [at] }) : at)
  const appIn = (language: Locale) => (
    <QueryClientProvider client={queryClient}>
      <TestLocalization locale={language}>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </TestLocalization>
    </QueryClientProvider>
  )
  const rendered = render(appIn(locale))
  const switchTo = (language: Locale) => rendered.rerender(appIn(language))
  return { ...rendered, router, queryClient, switchTo }
}

/** Cancels and clears the queries of every client rendered since the last call, so no request outlives its test. */
export async function cancelRenderedQueries() {
  const clients = renderedClients.splice(0)
  await Promise.all(clients.map((client) => client.cancelQueries()))
  clients.forEach((client) => client.clear())
}

function isErrorWithMessage(value: unknown, message: string): boolean {
  return typeof value === 'object' && value !== null && 'message' in value && value.message === message
}

function isRouteMatchWarning(args: unknown[]): boolean {
  return typeof args[0] === 'string' && args[0].startsWith('Warning: Error in route match: ')
}

/**
 * Silences React's report of the error with this message, which the current test provokes on purpose, and the router's warning that
 * directly follows it. Any other console output still shows.
 */
export function silenceProvokedErrors(message: string) {
  const { error, warn } = console
  let reportedProvokedError = false
  const errorSpy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    reportedProvokedError = args.some((arg) => isErrorWithMessage(arg, message))
    if (!reportedProvokedError) error(...args)
  })
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    const followsProvokedError = reportedProvokedError && isRouteMatchWarning(args)
    reportedProvokedError = false
    if (!followsProvokedError) warn(...args)
  })
  onTestFinished(() => {
    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })
}

export async function violations(container: HTMLElement): Promise<string[]> {
  const results = await axe.run(container)
  return results.violations.map(
    (violation) => `${violation.id}: ${violation.help} at ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  )
}

export async function pressWithFocusOnBody(button: HTMLElement) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft>]', target: button })
  act(() => button.blur())
  await user.pointer({ keys: '[/MouseLeft]', target: button })
}

export async function pressSkipLink() {
  await userEvent.click(screen.getByRole('link', { name: 'Skip to main content' }))
  expect(document.activeElement).toBe(screen.getByRole('main'))
}

export function focusedHeading(): string | undefined {
  const active = document.activeElement
  return active?.matches(':is(h1, h2)[tabindex="-1"]') ? `${active.tagName} ${active.textContent}` : undefined
}

export async function followDestination(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: 'Menu' }))
  await userEvent.click(within(await screen.findByRole('dialog', { name: 'Menu' })).getByRole('link', { name }))
}

export function recordAlerts() {
  const texts = new Set<string>()
  const observer = new MutationObserver(() => {
    for (const alert of screen.queryAllByRole('alert')) if (alert.textContent) texts.add(alert.textContent)
  })
  observer.observe(document.body, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return texts
}

export function loadingRegion(): HTMLElement {
  const region = document.querySelector<HTMLElement>('[role="status"][data-slot="loading-status"]')
  if (!region) throw new Error('The page has no region about its loading')
  return region
}

export function statusRegions(): HTMLElement[] {
  return screen.getAllByRole('status').filter((region) => region !== loadingRegion())
}

export async function openQuestion(trigger: string) {
  await userEvent.click(await screen.findByRole('button', { name: trigger }))
  return screen.findByRole('alertdialog')
}

export async function confirmQuestion(trigger: string, label = trigger) {
  const question = await openQuestion(trigger)
  await userEvent.click(within(question).getByRole('button', { name: label }))
  return question
}

export async function closeQuestion() {
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
}

export async function expectFailureInQuestion(trigger: string, label = trigger) {
  const question = await openQuestion(trigger)
  const confirming = within(question).getByRole<HTMLButtonElement>('button', { name: label })
  await userEvent.click(confirming)
  const error = await within(question).findByText('The server did not answer. Try again in a moment.')
  expect(error.closest('[role="alert"]')).toBeTruthy()
  expect(confirming.disabled).toBe(false)
  await waitFor(() => expect(document.activeElement).toBe(confirming))
}
