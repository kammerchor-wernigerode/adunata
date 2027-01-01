import path from 'node:path'
import { expect, settleFrames, test as base, type Route } from '../support/fixtures.ts'

export { expect }
export type { Locator, Page } from '../support/fixtures.ts'

const catalog = (locale: string) => (route: Route) =>
  route.fulfill({ path: path.resolve(import.meta.dirname, `../../../server/locales/${locale}.ftl`), contentType: 'text/plain; charset=utf-8' })

const answers: Record<string, (route: Route) => Promise<void>> = {
  'GET /api/catalogs/de': catalog('de'),
  'GET /api/catalogs/en': catalog('en'),
  'GET /api/legal-links': (route) => route.fulfill({ json: {} }),
  'GET /api/session': (route) => route.fulfill({ status: 401 }),
}

export const test = base.extend<{ unansweredRequests: string[] }>({
  unansweredRequests: [
    async ({ context }, use) => {
      const unanswered: string[] = []
      await context.route('**/api/**', async (route) => {
        const request = `${route.request().method()} ${new URL(route.request().url()).pathname}`
        const answer = answers[request]
        if (answer) {
          await answer(route)
        } else {
          unanswered.push(request)
          await route.abort()
        }
      })
      await use(unanswered)
      await settleFrames(context)
      expect(unanswered, 'requests that the test has to answer itself').toEqual([])
    },
    { auto: true },
  ],
})
