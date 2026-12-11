// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWithdrawPeriod } from './useWithdrawPeriod'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function startPeriod() {
  const onEnd = vi.fn<() => Promise<void>>(() => Promise.resolve())
  const { result } = renderHook(() => useWithdrawPeriod(onEnd, vi.fn<(running: boolean) => void>()))
  act(() => {
    result.current.toggle()
  })
  return { result, onEnd }
}

function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

function lateBy(milliseconds: number) {
  const now = performance.now.bind(performance)
  return vi.spyOn(performance, 'now').mockImplementation(() => now() + milliseconds)
}

describe('withdraw period', () => {
  it('takes a small lateness of a step off the next step', () => {
    const { result } = startPeriod()
    const late = lateBy(300)
    advance(1000)
    late.mockRestore()
    expect(result.current.left).toBe(9)
    advance(699)
    expect(result.current.left).toBe(9)
    advance(1)
    expect(result.current.left).toBe(8)
  })

  it.each([
    [400, 600],
    [999, 500],
    [1000, 1000],
  ])('after a step %i ms late runs the next step in %i ms', (lateness, nextStep) => {
    const { result } = startPeriod()
    const late = lateBy(lateness)
    advance(1000)
    late.mockRestore()
    advance(nextStep - 1)
    expect(result.current.left).toBe(9)
    advance(1)
    expect(result.current.left).toBe(8)
  })

  it('keeps the cadence over consecutive late steps', () => {
    const { result } = startPeriod()
    const late = lateBy(300)
    advance(1000)
    late.mockRestore()
    lateBy(500)
    advance(700)
    expect(result.current.left).toBe(8)
    advance(799)
    expect(result.current.left).toBe(8)
    advance(1)
    expect(result.current.left).toBe(7)
    advance(999)
    expect(result.current.left).toBe(7)
    advance(1)
    expect(result.current.left).toBe(6)
  })

  it('runs a full step after a stalled one, so the last second stays visible', () => {
    const { result, onEnd } = startPeriod()
    advance(8000)
    expect(result.current.left).toBe(2)
    const late = lateBy(5000)
    advance(1000)
    late.mockRestore()
    expect(result.current.left).toBe(1)
    advance(999)
    expect(onEnd).not.toHaveBeenCalled()
    advance(1)
    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('keeps at least a millisecond when a pause comes after an overdue second', () => {
    const { result, onEnd } = startPeriod()
    advance(3500)
    const late = lateBy(5000)
    act(() => {
      result.current.togglePause()
    })
    late.mockRestore()
    advance(60000)
    expect(onEnd).not.toHaveBeenCalled()
    expect(result.current.left).toBe(7)
    act(() => {
      result.current.togglePause()
    })
    advance(1)
    expect(result.current.left).toBe(6)
    advance(999)
    expect(result.current.left).toBe(6)
    advance(1)
    expect(result.current.left).toBe(5)
    advance(4999)
    expect(onEnd).not.toHaveBeenCalled()
    advance(1)
    expect(onEnd).toHaveBeenCalledOnce()
  })
})
