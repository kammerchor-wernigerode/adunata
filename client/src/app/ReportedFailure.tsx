import { useLayoutEffect } from 'react'
import { useFrame } from '@/app/frame'

export function ReportedFailure() {
  const setFailed = useFrame()?.setFailed
  useLayoutEffect(() => {
    setFailed?.(true)
    return () => setFailed?.(false)
  }, [setFailed])
  return null
}
