import { useEffect, useRef, useState } from 'react'

/** Milliseconds in which the organizer can withdraw a deletion before it is sent. */
const period = 10_000

function untilNextSecond(rest: number) {
  return rest % 1000 || 1000
}

/** Counts down the withdraw period of a deletion and runs `onEnd` when it ends. Once it ends, nothing is left to withdraw, while the countdown keeps reporting itself running until `stop`. `toggle` starts the period or withdraws it. `togglePause` stops the time or lets it run on from the rest. Unmounting withdraws the period, whether the time runs or stands, and `stop` reports nothing after it, so a request that outlives its section cannot end a later countdown. */
export function useWithdrawPeriod(onEnd: () => Promise<void>, onCountdown: (running: boolean) => void) {
  const [left, setLeft] = useState<number>()
  const [paused, setPaused] = useState(false)
  const [withdrawn, setWithdrawn] = useState(false)
  const counting = left !== undefined

  const endLatest = useRef(onEnd)
  useEffect(() => {
    endLatest.current = onEnd
  })

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const rest = useRef(period)
  const stepStart = useRef(0)
  const running = counting && !paused
  useEffect(() => {
    if (!running) return undefined
    let timer: ReturnType<typeof setTimeout>
    function schedule(late: number) {
      const next = untilNextSecond(rest.current)
      const caughtUp = late < next ? Math.min(late, next / 2) : 0
      stepStart.current = performance.now() - caughtUp
      timer = setTimeout(step, next - caughtUp)
    }
    function step() {
      const late = Math.max(0, performance.now() - stepStart.current - untilNextSecond(rest.current))
      rest.current -= untilNextSecond(rest.current)
      if (rest.current > 0) {
        setLeft(rest.current / 1000)
        schedule(late)
        return
      }
      setLeft(undefined)
      setPaused(false)
      void endLatest.current()
    }
    schedule(0)
    return () => clearTimeout(timer)
  }, [running])

  function toggle() {
    setWithdrawn(counting)
    setPaused(false)
    rest.current = period
    setLeft(counting ? undefined : period / 1000)
    onCountdown(!counting)
  }

  function togglePause() {
    if (!paused) {
      const passed = Math.max(0, performance.now() - stepStart.current)
      rest.current -= Math.min(passed, untilNextSecond(rest.current) - 1)
    }
    setPaused(!paused)
  }

  function stop() {
    setLeft(undefined)
    setPaused(false)
    if (mounted.current) onCountdown(false)
  }

  return { left, counting, paused, withdrawn, toggle, togglePause, stop }
}
