import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { focusArrival } from '@/app/focusArrival'
import { type FrameKind, useFrame } from '@/app/frame'
import { PageNotice } from '@/app/PageNotice'
import { RecordLink } from '@/components/RecordLink'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { useRecordGone } from '@/hooks/shownReasons'
import { useTranslate } from '@/l10n/translate'
import { isRecordKind, missingRecords } from '@/lib/missingRecords'

function frameFor(organizer: ReturnType<typeof useOrganizer>): FrameKind | undefined {
  if (organizer === undefined) return undefined
  return organizer ? 'organizer' : 'narrow'
}

export function NotFound({ data }: { data?: unknown }) {
  const translate = useTranslate()
  const surrounding = useFrame()?.kind
  const ownFrame = frameFor(useOrganizer())
  const frame = surrounding ?? ownFrame
  const record = isRecordKind(data) ? data : undefined
  useClearedLoadingAnnouncement()
  useRecordGone(record)

  useEffect(() => {
    if (frame) focusArrival()
  }, [frame])

  if (!frame) return null
  return (
    <PageNotice title={translate('not-found-title')} ownFrame={frame}>
      <p className="mt-2 first:mt-0">{translate(record ? missingRecords[record].sentence : 'not-found-text')}</p>
      <p className="mt-4">
        {record ? (
          <RecordLink record={record} />
        ) : (
          <Link to={frame === 'organizer' ? '/gatherings' : '/sign-in'} activeOptions={{ exact: true }}>
            {translate(frame === 'organizer' ? 'nav-to-gatherings' : 'not-found-to-sign-in')}
          </Link>
        )}
      </p>
    </PageNotice>
  )
}
