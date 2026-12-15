/// <reference lib="dom" />
import { test as base, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export { expect }
export type { Locator, Page } from '@playwright/test'

type Violation = { directive: string; blockedUri: string; documentUri: string }

const reportBinding = 'reportPolicyViolation'
const unreportedStore = 'unreportedPolicyViolations'

const isGoneDocument = (page: Page, error: unknown) =>
  page.isClosed() || (error instanceof Error && error.message.includes('Execution context was destroyed'))

/** Waits one task in the page, so that a queued violation reaches Node, and returns the violations the page could not report. */
const settle = async (page: Page): Promise<Violation[]> => {
  try {
    return await page.evaluate(
      (store) =>
        new Promise<Violation[]>((resolve) => {
          setTimeout(() => {
            resolve((window as unknown as Record<string, Violation[] | undefined>)[store] ?? [])
          }, 0)
        }),
      unreportedStore,
    )
  } catch (error) {
    if (isGoneDocument(page, error)) return []
    throw error
  }
}

/** The test of Playwright, which fails once a page of its browser context reports a violation of the Content Security Policy. */
export const test = base.extend<{ policyViolations: Violation[] }>({
  policyViolations: [
    async ({ context }, use) => {
      const violations: Violation[] = []
      await context.exposeBinding(reportBinding, (_source, violation: Violation) => {
        violations.push(violation)
      })
      await context.addInitScript(
        ({ binding, store }) => {
          const page = window as unknown as Record<string, unknown>
          const unreported: Violation[] = []
          page[store] = unreported
          document.addEventListener('securitypolicyviolation', (event) => {
            const violation = { directive: event.effectiveDirective, blockedUri: event.blockedURI, documentUri: event.documentURI }
            const report = page[binding] as ((violation: Violation) => void) | undefined
            if (typeof report === 'function') report(violation)
            else unreported.push(violation)
          })
        },
        { binding: reportBinding, store: unreportedStore },
      )
      await use(violations)
      const unreported = await Promise.all(context.pages().map(settle))
      expect([...violations, ...unreported.flat()], 'violations of the Content Security Policy').toEqual([])
    },
    { auto: true },
  ],
})
