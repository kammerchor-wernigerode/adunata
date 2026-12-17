/// <reference lib="dom" />
import { test as base, expect } from '@playwright/test'
import type { BrowserContext, Frame } from '@playwright/test'

export { expect }
export type { Locator, Page } from '@playwright/test'

export type Violation = { directive: string; blockedUri: string; documentUri: string }

export const policyViolationBinding = 'reportPolicyViolation'
const unreportedStore = 'unreportedPolicyViolations'
const settleLimitMs = 5000

const isGoneDocument = (frame: Frame, error: unknown) =>
  frame.isDetached() ||
  frame.page().isClosed() ||
  (error instanceof Error && error.message.includes('Execution context was destroyed'))

const describeReason = (reason: unknown) => {
  if (reason instanceof Error) return reason.message
  if (typeof reason === 'object' && reason !== null) return JSON.stringify(reason)
  return String(reason)
}

const withinLimit = async <T>(work: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`did not settle within ${settleLimitMs} ms`)), settleLimitMs)
  })
  try {
    return await Promise.race([work, limit])
  } finally {
    clearTimeout(timer)
  }
}

/** Waits for a round trip through a message channel in the frame, which gives a violation queued before it the chance to reach Node, and returns the violations the frame could not report. */
const settle = async (frame: Frame): Promise<Violation[]> => {
  try {
    return await withinLimit(
      frame.evaluate(
        (store) =>
          new Promise<Violation[]>((resolve) => {
            const channel = new MessageChannel()
            channel.port1.addEventListener('message', () => {
              channel.port1.close()
              resolve((window as unknown as Record<string, Violation[] | undefined>)[store] ?? [])
            })
            channel.port1.start()
            channel.port2.postMessage(null)
          }),
        unreportedStore,
      ),
    )
  } catch (error) {
    if (isGoneDocument(frame, error)) return []
    throw new Error(`frame ${frame.url()} could not be read: ${describeReason(error)}`, { cause: error })
  }
}

export const checkPolicyViolations = async (context: BrowserContext, violations: Violation[]) => {
  const frames = context.pages().flatMap((page) => page.frames())
  const results = await Promise.allSettled(frames.map(settle))
  const unreported = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
  expect([...violations, ...unreported], 'violations of the Content Security Policy').toEqual([])
  const failures = results.flatMap((result): Error[] => (result.status === 'rejected' ? [result.reason as Error] : []))
  if (failures.length > 0) {
    const messages = failures.map((failure) => failure.message).join('; ')
    throw new AggregateError(failures, `the policy check could not read every frame: ${messages}`)
  }
}

/** The test of Playwright, which fails once a page of its browser context reports a violation of the Content Security Policy. */
export const test = base.extend<{ policyViolations: Violation[] }>({
  policyViolations: [
    async ({ context }, use) => {
      const violations: Violation[] = []
      await context.exposeBinding(policyViolationBinding, (_source, violation: Violation) => {
        violations.push(violation)
      })
      await context.addInitScript(
        ({ binding, store }) => {
          const page = window as unknown as Record<string, unknown>
          const unreported: Violation[] = []
          page[store] = unreported
          document.addEventListener('securitypolicyviolation', (event) => {
            const violation = { directive: event.effectiveDirective, blockedUri: event.blockedURI, documentUri: event.documentURI }
            const report = page[binding] as ((violation: Violation) => void) | undefined
            if (typeof report === 'function') report(violation)
            else unreported.push(violation)
          })
        },
        { binding: policyViolationBinding, store: unreportedStore },
      )
      await use(violations)
      await checkPolicyViolations(context, violations)
    },
    { auto: true },
  ],
})
