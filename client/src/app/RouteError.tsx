import { useState } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { RequestError } from '@/api/requestError'
import { FailedRequest } from '@/app/FailedRequest'
import { Fault } from '@/app/Fault'
import type { FrameKind } from '@/app/frame'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'

export function RouteError({ error }: { error?: unknown }) {
  const organizer = useOrganizer()
  const [ownFrame] = useState<FrameKind>(organizer ? 'organizer' : 'narrow')
  useClearedLoadingAnnouncement()
  return error instanceof RequestError ? <FailedRequest error={error} ownFrame={ownFrame} /> : <Fault ownFrame={ownFrame} />
}
