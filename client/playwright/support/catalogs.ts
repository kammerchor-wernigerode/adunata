import type { Page } from './fixtures.ts'

const retries = 3
const longestPauseBeforeRetryMs = 4000

export async function loadUntilGivenUp(page: Page, catalog: string, load: () => Promise<unknown>): Promise<void> {
  const answers = Array.from({ length: 1 + retries }, (_, earlierAnswers) => {
    let toSkip = earlierAnswers
    return page.waitForResponse((response) => response.url().endsWith(`/api/catalogs/${catalog}`) && toSkip-- === 0)
  })
  await Promise.all([answers[0], load()])
  for (const answer of answers.slice(1)) await Promise.all([answer, page.clock.runFor(longestPauseBeforeRetryMs)])
}
