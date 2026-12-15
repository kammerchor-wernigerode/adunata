import { expect, test } from './fixtures.ts'
import type { Page } from './fixtures.ts'

type Violation = { directive: string; documentUri: string }

const serveProbe = (target: Pick<Page, 'route'>) =>
  target.route('**/policy-probe', (route) =>
    route.fulfill({
      headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" },
      body: '<!doctype html><style>body { color: red }</style><p>probe</p>',
    }),
  )

const collectProbeViolation = (policyViolations: Violation[]) =>
  expect
    .poll(() => policyViolations.filter(isProbeViolation).map((violation) => violation.directive))
    .toContain('style-src-elem')

const isProbeViolation = (violation: Violation) => violation.documentUri.endsWith('/policy-probe')

const removeProbeViolations = (policyViolations: Violation[]) => {
  const others = policyViolations.filter((violation) => !isProbeViolation(violation))
  policyViolations.splice(0, policyViolations.length, ...others)
}

const appendStyle = (page: Page) =>
  page.evaluate(() => {
    const style = document.createElement('style')
    style.textContent = 'p { color: red }'
    document.head.append(style)
  })

test('the fixture collects a violation of the Content Security Policy', async ({ page, policyViolations }) => {
  await serveProbe(page)
  await page.goto('/policy-probe')

  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)
})

test('the fixture collects a violation in a page opened later', async ({ context, policyViolations }) => {
  await serveProbe(context)
  const page = await context.newPage()
  await page.goto('/policy-probe')

  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)
})

test('the fixture fails a test whose page lost the binding', async ({ page, policyViolations }) => {
  test.fail()
  await serveProbe(page)
  await page.goto('/policy-probe')
  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)

  await page.evaluate(() => {
    Reflect.deleteProperty(window, 'reportPolicyViolation')
  })
  await appendStyle(page)
})

test('the fixture fails a test whose last step causes a violation', async ({ page, policyViolations }) => {
  test.fail()
  await serveProbe(page)
  await page.goto('/policy-probe')
  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)

  await appendStyle(page)
})
