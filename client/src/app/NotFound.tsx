import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { focusArrival } from '@/app/focusArrival'
import type { FrameKind } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { useTranslate } from '@/l10n/translate'

function frameFor(organizer: ReturnType<typeof useOrganizer>): FrameKind | undefined {
  if (organizer === undefined) return undefined
  return organizer ? 'organizer' : 'narrow'
}

export function NotFound() {
  const translate = useTranslate()
  const frame = frameFor(useOrganizer())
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
      <p className="mt-2 first:mt-0">{translate('not-found-text')}</p>
      <p className="mt-4">
        <Link to={inOrganizerFrame ? '/gatherings' : '/sign-in'} activeOptions={{ exact: true }}>
          {translate(inOrganizerFrame ? 'nav-to-gatherings' : 'not-found-to-sign-in')}
        </Link>
      </p>
    </Section>
  )
  return (
    <PageFrame kind={frame}>
      {inOrganizerFrame ? (
        <>
          {title}
          <NarrowColumn>{section}</NarrowColumn>
        </>
      ) : (
        section
      )}
    </PageFrame>
  )
}
