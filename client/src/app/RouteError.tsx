import { type Query, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { holdsSession, sessionQueryOptions, useOrganizer } from '@/access/useOrganizer'
import { type FrameKind, useFrame } from '@/app/frame'
import { loadBehindNotice } from '@/app/loadBehindNotice'
import { PageFrame } from '@/app/PageFrame'
import { ReportedFailure } from '@/app/ReportedFailure'
import { ActionButton } from '@/components/ActionButton'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { startPageClock } from '@/lib/pageClock'
import { countingUses, countUse } from '@/lib/pressUses'
import { hasFailed } from '@/lib/source'
import { finished } from '@/lib/succeeded'

export function RouteError({ error }: { error?: unknown }) {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const surrounding = useFrame()?.kind
  const organizer = useOrganizer()
  const [ownFrame] = useState<FrameKind>(organizer ? 'organizer' : 'narrow')
  const id = useId()
  const { action, retry } = useRetry(id)
  useClearedLoadingAnnouncement()

  const failing = useRef(new Set<string>())

  useEffect(() => {
    for (const query of queryClient.getQueryCache().findAll({ predicate: (candidate) => failsPage(candidate, error) })) failing.current.add(query.queryHash)
  }, [queryClient, error])

  function isMissing({ queryHash, state }: Query) {
    return failing.current.has(queryHash) && (state.data === undefined || hasFailed(state))
  }

  async function reload() {
    startPageClock()
    const { pathname } = router.state.location
    const sessionChecked = await finished(() => countingUses(queryClient).query(sessionQueryOptions()))
    if (!sessionChecked && surrounding !== 'narrow') return false
    const ofFrame = queryClient.getQueryCache().findAll({ predicate: isMissingInFrame })
    void finished(() => Promise.all(ofFrame.map(loadAgain)))
    const missing = queryClient.getQueryCache().findAll({ predicate: isMissing })
    if (!(await finished(() => Promise.all(missing.map(loadAgain))))) return false
    if (router.state.location.pathname !== pathname) return false
    await loadBehindNotice(router)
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
      <ActionButton id={id} action={action} runningText="running-load" className="mt-6" onClick={() => retry(reload)}>
        {translate('error-retry')}
      </ActionButton>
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

function loadAgain(query: Query) {
  countUse(query.queryHash)
  return query.fetch()
}

function isMissingInFrame(query: Query) {
  return query.getObserversCount() > 0 && hasFailed(query.state) && !holdsSession(query)
}

function failsPage(query: Query, error: unknown) {
  return hasFailed(query.state) && !holdsSession(query) && (query.state.status === 'success' || query.state.error === error)
}
