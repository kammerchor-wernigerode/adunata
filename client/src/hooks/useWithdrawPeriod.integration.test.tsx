// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWithdrawPeriod } from './useWithdrawPeriod'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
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
    advance(5500)
    expect(onEnd).not.toHaveBeenCalled()
    advance(1000)
    expect(onEnd).toHaveBeenCalledOnce()
  })
})
