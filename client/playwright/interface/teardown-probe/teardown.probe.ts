import { test } from '../../support/fixtures.ts'

test('the probe page breaks the policy', async ({ page }) => {
  await page.route('**/policy-probe', (route) =>
    route.fulfill({
      headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" },
      body: '<!doctype html><style>body { color: red }</style><p>probe</p>',
    }),
  )
  await page.goto('/policy-probe')
})
