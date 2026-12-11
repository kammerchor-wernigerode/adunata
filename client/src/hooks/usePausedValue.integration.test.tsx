// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePausedValue } from './usePausedValue'

afterEach(() => {
  vi.useRealTimers()
})

describe('paused value', () => {
  it('follows the value only after it has not changed for the pause', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ value }) => usePausedValue(value, 500), { initialProps: { value: 'a' } })
    rerender({ value: 'b' })
    act(() => {
      vi.advanceTimersByTime(400)
    })
    rerender({ value: 'c' })
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(result.current).toBe('a')
    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(result.current).toBe('c')
  })
})
