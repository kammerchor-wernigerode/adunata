/// <reference lib="dom" />
import { test as base, expect } from '@playwright/test'

export { expect }
export type { Locator, Page } from '@playwright/test'

type Violation = { directive: string; blockedUri: string; documentUri: string }

const reportBinding = 'reportPolicyViolation'

/** The test of Playwright, which fails once a page of its browser context reports a violation of the Content Security Policy. */
export const test = base.extend<{ policyViolations: Violation[] }>({
  policyViolations: [
    async ({ context }, use) => {
      const violations: Violation[] = []
      await context.exposeBinding(reportBinding, (_source, violation: Violation) => {
        violations.push(violation)
      })
      await context.addInitScript((binding) => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = (window as unknown as Record<string, (violation: Violation) => void>)[binding]!
          report({ directive: event.effectiveDirective, blockedUri: event.blockedURI, documentUri: event.documentURI })
        })
      }, reportBinding)
      await use(violations)
      expect(violations, 'violations of the Content Security Policy').toEqual([])
    },
    { auto: true },
  ],
})
