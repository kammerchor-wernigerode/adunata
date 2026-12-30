import type { ReactNode } from 'react'
import { type FrameKind, useFrame } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'
import { ReportedFailure } from '@/app/ReportedFailure'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'

type PageNoticeProps = { title: string; ownFrame: FrameKind; children: ReactNode }

export function PageNotice({ title, ownFrame, children }: PageNoticeProps) {
  const surrounding = useFrame()?.kind
  const frame = surrounding ?? ownFrame
  const inOrganizerFrame = frame === 'organizer'
  const heading = <PageTitle title={title} />
  const section = (
    <Section>
      {!inOrganizerFrame && heading}
      {children}
    </Section>
  )
  const content = inOrganizerFrame ? (
    <>
      <ReportedFailure />
      {heading}
      <NarrowColumn>{section}</NarrowColumn>
    </>
  ) : (
    section
  )
  return surrounding ? content : <PageFrame kind={frame}>{content}</PageFrame>
}
