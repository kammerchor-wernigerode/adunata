import { act } from '@testing-library/react'
import { onTestFinished, vi } from 'vitest'

function isWaitOfPage(delay = 0): boolean {
  return delay >= 30 && delay < 10_000
}

export function stopClock() {
  const running = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout'] })
  const stopped = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  const waits = new Set<unknown>()

  globalThis.setTimeout = Object.assign((callback: () => void, delay?: number, ...args: unknown[]) => {
    if (!isWaitOfPage(delay)) return running.setTimeout(callback, delay, ...args)
    const wait = stopped.setTimeout(callback, delay, ...args)
    waits.add(wait)
    return wait
  }, running.setTimeout)
  globalThis.clearTimeout = (timer) => (waits.has(timer) ? stopped.clearTimeout(timer) : running.clearTimeout(timer))
  onTestFinished(() => void vi.useRealTimers())

  return { pass: (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds)) }
}
