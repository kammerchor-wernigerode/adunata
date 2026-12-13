import { test as base, expect } from '@playwright/test'

export { expect }
export type { Locator, Page } from '@playwright/test'

/** The test of Playwright, which fails once a page of its browser context logs a violation of the Content Security Policy. */
export const test = base.extend<{ policyViolations: void }>({
  policyViolations: [
    async ({ context }, use) => {
      const violations: string[] = []
      context.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) violations.push(message.text())
      })
      await use()
      expect(violations, 'violations of the Content Security Policy').toEqual([])
    },
    { auto: true },
  ],
})
