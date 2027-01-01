import { Navigate } from '@tanstack/react-router'
import { useLayoutEffect } from 'react'
import { continueLoadingOn } from '@/hooks/loadingAnnouncement'

export function ProjectOfLink({ secret, loading }: { secret: string; loading: boolean }) {
  useLayoutEffect(() => {
    if (loading) continueLoadingOn('/project')
  }, [loading])
  return <Navigate to="/project" hash={secret} replace />
}
