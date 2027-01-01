import { useEffect, useState } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { RequestError } from '@/api/requestError'
import { FailedRequest } from '@/app/FailedRequest'
import { Fault } from '@/app/Fault'
import { focusArrival } from '@/app/focusArrival'
import type { FrameKind } from '@/app/frame'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'

export function RouteError({ error }: { error?: unknown }) {
  const organizer = useOrganizer()
  const [ownFrame] = useState<FrameKind>(organizer ? 'organizer' : 'narrow')
  const [replacesFocusedHeading] = useState(() => document.activeElement?.matches('main h1') === true)
  useClearedLoadingAnnouncement()

  useEffect(() => {
    if (replacesFocusedHeading) focusArrival()
  }, [replacesFocusedHeading])

  return error instanceof RequestError ? <FailedRequest error={error} ownFrame={ownFrame} /> : <Fault ownFrame={ownFrame} />
}
