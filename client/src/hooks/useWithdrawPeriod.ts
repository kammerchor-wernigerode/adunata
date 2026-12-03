import { useEffect, useRef, useState } from 'react'

/** Seconds in which the organizer can withdraw a deletion before it is sent. */
const period = 10

/** Counts down the withdraw period of a deletion and runs `onEnd` when it ends. `toggle` starts the period or withdraws it, `stop` ends a running one. Unmounting withdraws it too. */
export function useWithdrawPeriod(onEnd: () => Promise<void>, onCountdown: (running: boolean) => void) {
  const [left, setLeft] = useState<number>()
  const [withdrawn, setWithdrawn] = useState(false)
  const counting = left !== undefined

  const endLatest = useRef(onEnd)
  useEffect(() => {
    endLatest.current = onEnd
  })

  useEffect(() => {
    if (!counting) return undefined
    let rest = period
    const timer = setInterval(() => {
      rest -= 1
      setLeft(rest)
      if (rest === 0) {
        clearInterval(timer)
        void endLatest.current()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [counting])

  function toggle() {
    setWithdrawn(counting)
    setLeft(counting ? undefined : period)
    onCountdown(!counting)
  }

  function stop() {
    setLeft(undefined)
    onCountdown(false)
  }

  return { left, counting, withdrawn, toggle, stop }
}
