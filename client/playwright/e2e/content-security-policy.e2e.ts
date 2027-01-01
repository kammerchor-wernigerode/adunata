import { contentSecurityPolicy } from '../support/contentSecurityPolicy.ts'
import { expect, test } from '../support/fixtures.ts'

test('the server sends the policy under which the tests of the interface run', async ({ page }) => {
  const answer = (await page.goto('/sign-in'))!
  const sent = answer.headers()['content-security-policy']!
  const [, nonce] = /'nonce-([0-9a-f]{64})'/.exec(sent) ?? []
  expect(sent).toBe(contentSecurityPolicy(nonce ?? 'missing'))
})
