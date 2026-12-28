import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { holdsSession, sessionQueryOptions, useOrganizer } from '@/access/useOrganizer'
import { type FrameKind, useFrame } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'
import { ReportedFailure } from '@/app/ReportedFailure'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { hasFailed } from '@/lib/dataOf'
import { finished } from '@/lib/succeeded'

export function RouteError() {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const surrounding = useFrame()?.kind
  const organizer = useOrganizer()
  const [ownFrame] = useState<FrameKind>(organizer ? 'organizer' : 'narrow')
  const id = useId()
  const { pending, retry } = useRetry(id)

  async function reload() {
    const sessionChecked = await finished(() => queryClient.query(sessionQueryOptions()))
    if (!sessionChecked && surrounding !== 'narrow') return false
    await queryClient.resetQueries({ predicate: (query) => hasFailed(query.state) && !holdsSession(query) })
    await router.invalidate()
    return !router.state.matches.some((match) => match.status === 'error')
  }

  const title = <PageTitle title={translate('error-page-title')} />
  const frame = surrounding ?? ownFrame
  const inOrganizerFrame = frame === 'organizer'
  const section = (
    <Section>
      {!inOrganizerFrame && title}
      <p role="alert" className="mt-2 first:mt-0">
        {translate('error-unexpected')}
      </p>
      <Button id={id} className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal" disabled={pending} onClick={() => retry(reload)}>
        {translate('error-retry')}
      </Button>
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
