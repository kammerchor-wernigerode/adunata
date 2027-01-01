import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPage } from './loadPage'
import { startPageClock } from './pageClock'

const held = new Promise<never>(() => {})

function observed(page: Promise<void>) {
  const state = { ended: false }
  void page.then(() => (state.ended = true))
  return state
}

beforeEach(() => {
  vi.useFakeTimers()
  startPageClock()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('requests of a page', () => {
  it('fails with the critical data while another request still runs', async () => {
    const failure = new Error('no gathering')
    await expect(loadPage({ critical: Promise.reject(failure), secondary: [held] })).rejects.toBe(failure)
  })

  it('waits for the other data until one second after the press and not after the critical data', async () => {
    const critical = new Promise<void>((resolve) => setTimeout(resolve, 700))
    const page = observed(loadPage({ critical, secondary: [held] }))
    await vi.advanceTimersByTimeAsync(999)
    expect(page.ended).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(page.ended).toBe(true)
  })

  it('appears at once when the critical data arrive after more than a second', async () => {
    const critical = new Promise<void>((resolve) => setTimeout(resolve, 3000))
    const page = observed(loadPage({ critical, secondary: [held] }))
    await vi.advanceTimersByTimeAsync(3001)
    expect(page.ended).toBe(true)
  })

  it('appears although other data fail', async () => {
    await expect(loadPage({ critical: Promise.resolve(), secondary: [Promise.reject(new Error('no responses'))] })).resolves.toBeUndefined()
  })

  it('waits only for the data that the critical data ask for', async () => {
    await expect(loadPage({ critical: Promise.resolve('gathering'), secondary: [held], waitsFor: () => [] })).resolves.toBeUndefined()
  })

  it('waits until one second after a press that came while it ran', async () => {
    const page = observed(loadPage({ critical: Promise.resolve(), secondary: [held] }))
    await vi.advanceTimersByTimeAsync(400)
    startPageClock()
    await vi.advanceTimersByTimeAsync(999)
    expect(page.ended).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(page.ended).toBe(true)
  })

  it.each([
    ['before', 0],
    ['during', 400],
  ])('appears within a second when the clock of the device goes back %s the wait', async (_, sincePress) => {
    const page = observed(loadPage({ critical: Promise.resolve(), secondary: [held] }))
    await (sincePress > 0 && vi.advanceTimersByTimeAsync(sincePress))
    vi.setSystemTime(Date.now() - 86_400_000)
    await vi.advanceTimersByTimeAsync(1000)
    expect(page.ended).toBe(true)
  })
})
