import { useEffect, useRef, useState } from 'react'

/** Milliseconds in which the organizer can withdraw a deletion before it is sent. */
const period = 10_000

/** Counts down the withdraw period of a deletion and runs `onEnd` when it ends. Once it ends, nothing is left to withdraw, while the countdown keeps reporting itself running until `stop`. `toggle` starts the period or withdraws it. `togglePause` stops the time or lets it run on from the rest. Unmounting withdraws the period, whether the time runs or stands. */
export function useWithdrawPeriod(onEnd: () => Promise<void>, onCountdown: (running: boolean) => void) {
  const [rest, setRest] = useState<number>()
  const [paused, setPaused] = useState(false)
  const [withdrawn, setWithdrawn] = useState(false)
  const counting = rest !== undefined
  const left = counting ? Math.ceil(rest / 1000) : undefined

  const endLatest = useRef(onEnd)
  useEffect(() => {
    endLatest.current = onEnd
  })

  const deadline = useRef(0)
  const running = counting && !paused
  useEffect(() => {
    if (!running) return undefined
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      const remaining = deadline.current - Date.now()
      if (remaining <= 0) {
        setRest(undefined)
        setPaused(false)
        void endLatest.current()
        return
      }
      setRest(remaining)
      timer = setTimeout(tick, remaining % 1000 || 1000)
    }
    tick()
    return () => clearTimeout(timer)
  }, [running])

  function toggle() {
    setWithdrawn(counting)
    setPaused(false)
    deadline.current = Date.now() + period
    setRest(counting ? undefined : period)
    onCountdown(!counting)
  }

  function togglePause() {
    if (paused) {
      deadline.current = Date.now() + (rest ?? 0)
    } else {
      setRest(deadline.current - Date.now())
    }
    setPaused(!paused)
  }

  function stop() {
    setRest(undefined)
    setPaused(false)
    onCountdown(false)
  }

  return { left, counting, paused, withdrawn, toggle, togglePause, stop }
}
