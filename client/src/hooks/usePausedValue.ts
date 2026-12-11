import { useEffect, useState } from 'react'

/** The value once it has not changed for `pause` milliseconds, so that a live region speaks it only after typing or ticking pauses. */
export function usePausedValue<T>(value: T, pause: number): T {
  const [paused, setPaused] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setPaused(value), pause)
    return () => clearTimeout(timer)
  }, [value, pause])
  return paused
}
