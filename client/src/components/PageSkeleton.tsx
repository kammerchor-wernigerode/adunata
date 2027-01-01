import { useMatch, useRouter } from '@tanstack/react-router'
import { type ReactNode, useLayoutEffect } from 'react'
import { SkeletonFrame } from '@/components/SkeletonFrame'
import { useAnnouncedPageSkeleton } from '@/hooks/loadingAnnouncement'
import { useShownName } from '@/hooks/useShownName'
import { focusMain } from '@/lib/mainArea'
import { endStartSign } from '@/lib/startSign'

export function PageSkeleton({ children }: { children: ReactNode }) {
  const router = useRouter()
  const page = useMatch({ strict: false, select: ({ id }) => id })
  const name = useShownName()
  useAnnouncedPageSkeleton(page)
  useLayoutEffect(endStartSign, [])

  useLayoutEffect(() => {
    const firstPage = router.state.resolvedLocation === undefined
    if (firstPage) return
    document.documentElement.scrollTop = 0
    if (document.activeElement === document.body) focusMain({ preventScroll: true })
  }, [router])

  return (
    <>
      {name && <title>{name.text}</title>}
      <SkeletonFrame>{children}</SkeletonFrame>
    </>
  )
}
