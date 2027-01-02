import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'

import { contentSecurityPolicy, nonceOfBuiltPage } from '../support/contentSecurityPolicy.ts'
import { test as interfaceTest } from './fixtures.ts'
import { checkPolicyViolations, expect, policyViolationBinding, test, type Page, type Violation } from '../support/fixtures.ts'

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

const serveBlank = (target: Pick<Page, 'route'>, address: string) =>
  target.route(`**${address}`, (route) =>
    route.fulfill({ headers: { 'content-type': 'text/html' }, body: '<!doctype html><p>blank</p>' }),
  )

const blockMainThread = async (page: Page, address: string) => {
  await serveBlank(page, address)
  await page.goto(address)
  page
    .evaluate(() => {
      for (;;);
    })
    .catch(() => undefined)
}

const teardownProbe = path.join(import.meta.dirname, 'teardown-probe')

const nestedRunEnvironment = (outputDir: string) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(TEST_|PW_)/.test(name))),
  ADUNATA_PROBE_OUTPUT: outputDir,
  FORCE_COLOR: '0',
})

const nestedRunDeadlineMs = 60_000

const waitForExitCode = async (child: ChildProcess) => {
  const deadline = AbortSignal.timeout(nestedRunDeadlineMs)
  try {
    const [code] = (await once(child, 'close', { signal: deadline })) as [number | null]
    return code
  } catch (error) {
    if (!deadline.aborted) throw error
    throw new Error(`the nested run did not finish within ${nestedRunDeadlineMs} ms`, { cause: error })
  }
}

const endProcessGroup = (child: ChildProcess) => {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    return
  }
}

const runTeardownProbe = async (outputDir: string) => {
  const cli = path.join(import.meta.dirname, '..', '..', 'node_modules', '@playwright', 'test', 'cli.js')
  const child = spawn(process.execPath, [cli, 'test', '--config', path.join(teardownProbe, 'playwright.config.ts')], {
    env: nestedRunEnvironment(outputDir),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })
  let output = ''
  child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()))
  child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()))
  try {
    return { code: await waitForExitCode(child), output }
  } finally {
    endProcessGroup(child)
  }
}

const rejectsWithViolations = (check: Promise<void>) =>
  expect(check).rejects.toThrow('violations of the Content Security Policy')

interfaceTest('the preview server sends the policy', async ({ page }) => {
  const answer = (await page.goto('/sign-in'))!
  expect(answer.headers()['content-security-policy']).toBe(contentSecurityPolicy(nonceOfBuiltPage))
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

test('the fixture fails a test after it when a page broke the policy', async () => {
  test.slow()
  const { code, output } = await runTeardownProbe(test.info().outputPath('teardown-probe'))

  expect(output).toContain('the probe page breaks the policy')
  expect(output).toContain('violations of the Content Security Policy')
  expect(code).toBe(1)
})

test('the fixture names a frame that does not settle within the limit', async ({ context, page, policyViolations }) => {
  try {
    await blockMainThread(page, '/policy-blocked')

    await expect(checkPolicyViolations(context, policyViolations)).rejects.toThrow('did not settle')
  } finally {
    await page.close()
  }
})

test('the fixture names every frame it could not read', async ({ context, page, policyViolations }) => {
  const second = await context.newPage()
  try {
    await blockMainThread(page, '/policy-blocked-first')
    await blockMainThread(second, '/policy-blocked-second')

    const failure: unknown = await checkPolicyViolations(context, policyViolations).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(AggregateError)
    const { errors, message } = failure as AggregateError
    expect(errors).toHaveLength(2)
    expect(message).toContain('/policy-blocked-first')
    expect(message).toContain('/policy-blocked-second')
  } finally {
    await page.close()
    await second.close()
  }
})
