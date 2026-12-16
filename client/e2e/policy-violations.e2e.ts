import { checkPolicyViolations, expect, policyViolationBinding, test, type Page, type Violation } from './fixtures.ts'

const serveProbe = (target: Pick<Page, 'route'>) =>
  target.route('**/policy-probe', (route) =>
    route.fulfill({
      headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" },
      body: '<!doctype html><style>body { color: red }</style><p>probe</p>',
    }),
  )

const serveProbeHost = (target: Pick<Page, 'route'>) =>
  target.route('**/policy-probe-host', (route) =>
    route.fulfill({
      headers: { 'content-type': 'text/html' },
      body: '<!doctype html><iframe src="/policy-probe"></iframe>',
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

const appendStyle = (target: Pick<Page, 'evaluate'>) =>
  target.evaluate(() => {
    const style = document.createElement('style')
    style.textContent = 'p { color: red }'
    document.head.append(style)
  })

const deleteBinding = async (target: Pick<Page, 'evaluate'>) => {
  const deleted = await target.evaluate((binding) => Reflect.deleteProperty(window, binding), policyViolationBinding)
  expect(deleted).toBe(true)
}

const loadProbeWithoutBinding = async (page: Page, policyViolations: Violation[]) => {
  await page.goto('/policy-probe')
  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)
  await deleteBinding(page)
  await appendStyle(page)
}

const rejectsWithViolations = (check: Promise<void>) =>
  expect(check).rejects.toThrow('violations of the Content Security Policy')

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

test('the fixture fails a test whose page lost the binding', async ({ context, page, policyViolations }) => {
  await serveProbe(page)
  await loadProbeWithoutBinding(page, policyViolations)

  await rejectsWithViolations(checkPolicyViolations(context, policyViolations))
  await page.close()
})

test('the fixture fails a test whose child frame lost the binding', async ({ context, page, policyViolations }) => {
  await serveProbe(page)
  await serveProbeHost(page)
  await page.goto('/policy-probe-host')
  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)
  const child = page.frames().find((frame) => frame.url().endsWith('/policy-probe'))
  if (!child) throw new Error('the probe frame is missing')

  await deleteBinding(child)
  await appendStyle(child)

  await rejectsWithViolations(checkPolicyViolations(context, policyViolations))
  await page.close()
})

test('the fixture fails a test on a violation reported during its last step', async ({ context, page, policyViolations }) => {
  await serveProbe(page)
  await page.goto('/policy-probe')
  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)

  await appendStyle(page)

  await rejectsWithViolations(checkPolicyViolations(context, policyViolations))
  removeProbeViolations(policyViolations)
})

test('the fixture checks a page whose fake clock is paused', async ({ page, policyViolations }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-02T00:00:00Z'))
  await serveProbe(page)
  await page.goto('/policy-probe')

  await collectProbeViolation(policyViolations)
  removeProbeViolations(policyViolations)
})

test('the fixture reports violations before a crashed page', async ({ context, page, policyViolations }) => {
  const crashed = page.waitForEvent('crash')
  await page.goto('chrome://crash').catch(() => undefined)
  await crashed
  const violating = await context.newPage()
  await serveProbe(violating)
  await loadProbeWithoutBinding(violating, policyViolations)

  await rejectsWithViolations(checkPolicyViolations(context, policyViolations))
  await violating.close()
  await expect(checkPolicyViolations(context, policyViolations)).rejects.toThrow(/crash/i)
  await page.close()
})
