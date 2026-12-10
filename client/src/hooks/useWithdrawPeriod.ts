import { useEffect, useRef, useState } from 'react'

/** Seconds in which the organizer can withdraw a deletion before it is sent. */
const period = 10

/** Counts down the withdraw period of a deletion and runs `onEnd` when it ends. Once it ends, nothing is left to withdraw, while the countdown keeps reporting itself running until `stop`. `toggle` starts the period or withdraws it. `togglePause` stops the time or lets it run on from the rest. Unmounting withdraws the period, whether the time runs or stands. */
export function useWithdrawPeriod(onEnd: () => Promise<void>, onCountdown: (running: boolean) => void) {
  const [left, setLeft] = useState<number>()
  const [paused, setPaused] = useState(false)
  const [withdrawn, setWithdrawn] = useState(false)
  const counting = left !== undefined

  const endLatest = useRef(onEnd)
  useEffect(() => {
    endLatest.current = onEnd
  })

  const rest = useRef(period)
  const running = counting && !paused
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      rest.current -= 1
      if (rest.current > 0) {
        setLeft(rest.current)
        return
      }
      clearInterval(timer)
      setLeft(undefined)
      setPaused(false)
      void endLatest.current()
    }, 1000)
    return () => clearInterval(timer)
  }, [running])

  function toggle() {
    setWithdrawn(counting)
    setPaused(false)
    rest.current = period
    setLeft(counting ? undefined : period)
    onCountdown(!counting)
  }

  function togglePause() {
    setPaused(!paused)
  }

  function stop() {
    setLeft(undefined)
    setPaused(false)
    onCountdown(false)
  }

  return { left, counting, paused, withdrawn, toggle, togglePause, stop }
}
