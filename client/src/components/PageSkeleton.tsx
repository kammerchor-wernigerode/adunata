import { useMatch, useRouter } from '@tanstack/react-router'
import { type ReactNode, useEffect } from 'react'
import { SkeletonFrame } from '@/components/SkeletonFrame'
import { useAnnouncedPageSkeleton } from '@/hooks/loadingAnnouncement'
import { useShownName } from '@/hooks/useShownName'
import { focusMain } from '@/lib/mainArea'

export function PageSkeleton({ children }: { children: ReactNode }) {
  const router = useRouter()
  const page = useMatch({ strict: false, select: ({ id }) => id })
  const name = useShownName()
  useAnnouncedPageSkeleton(page)

  useEffect(() => {
    const firstPage = router.state.resolvedLocation === undefined
    if (!firstPage && document.activeElement === document.body) focusMain()
  }, [router])

  return (
    <>
      {name && <title>{name.text}</title>}
      <SkeletonFrame>{children}</SkeletonFrame>
    </>
  )
}
