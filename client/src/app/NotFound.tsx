import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { focusArrival } from '@/app/focusArrival'
import { type FrameKind, useFrame } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'
import { ReportedFailure } from '@/app/ReportedFailure'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordLink } from '@/components/RecordLink'
import { Section } from '@/components/Section'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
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

  useEffect(() => {
    if (frame) focusArrival()
  }, [frame])

  if (!frame) return null
  const title = <PageTitle title={translate('not-found-title')} />
  const inOrganizerFrame = frame === 'organizer'
  const section = (
    <Section>
      {!inOrganizerFrame && title}
      <p className="mt-2 first:mt-0">{translate(record ? missingRecords[record].sentence : 'not-found-text')}</p>
      <p className="mt-4">
        {record ? (
          <RecordLink record={record} />
        ) : (
          <Link to={inOrganizerFrame ? '/gatherings' : '/sign-in'} activeOptions={{ exact: true }}>
            {translate(inOrganizerFrame ? 'nav-to-gatherings' : 'not-found-to-sign-in')}
          </Link>
        )}
      </p>
    </Section>
  )
  const content = inOrganizerFrame ? (
    <>
      <ReportedFailure />
      {title}
      <NarrowColumn>{section}</NarrowColumn>
    </>
  ) : (
    section
  )
  return surrounding ? content : <PageFrame kind={frame}>{content}</PageFrame>
}
