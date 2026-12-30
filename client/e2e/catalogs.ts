import type { Page } from './fixtures.ts'

const retries = 3
const longestPauseBeforeRetryMs = 4000

export async function loadUntilGivenUp(page: Page, catalog: string, load: () => Promise<unknown>): Promise<void> {
  const refused = () => page.waitForResponse(`**/api/catalogs/${catalog}`)
  await Promise.all([refused(), load()])
  for (let retry = 1; retry <= retries; retry += 1) await Promise.all([refused(), page.clock.runFor(longestPauseBeforeRetryMs)])
}
