import { expect, test } from './fixtures.ts'

test('the fixture collects a violation of the Content Security Policy', async ({ page, policyViolations }) => {
  await page.route('**/policy-probe', (route) =>
    route.fulfill({
      headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" },
      body: '<!doctype html><style>body { color: red }</style><p>probe</p>',
    }),
  )
  await page.goto('/policy-probe')

  await expect.poll(() => policyViolations.map((violation) => violation.directive)).toContain('style-src-elem')
  policyViolations.splice(0)
})
