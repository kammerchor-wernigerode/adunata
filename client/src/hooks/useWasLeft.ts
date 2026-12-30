import { useEffect, useRef } from 'react'
import { useRouter } from '@tanstack/react-router'

export function useWasLeft() {
  const router = useRouter()
  const pagePath = useRef('')

  useEffect(() => {
    pagePath.current = router.latestLocation.pathname
    return () => {
      pagePath.current = ''
    }
  }, [router])

  return () => router.latestLocation.pathname !== pagePath.current
}
