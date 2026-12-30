import { type Query, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useId, useRef } from 'react'
import { holdsSession, sessionQueryOptions } from '@/access/useOrganizer'
import type { RequestError } from '@/api/requestError'
import { type FrameKind, useFrame } from '@/app/frame'
import { loadBehindNotice } from '@/app/loadBehindNotice'
import { PageNotice } from '@/app/PageNotice'
import { ActionButton } from '@/components/ActionButton'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { startPageClock } from '@/lib/pageClock'
import { hasFailed } from '@/lib/source'
import { finished } from '@/lib/succeeded'

export function FailedRequest({ error, ownFrame }: { error: RequestError; ownFrame: FrameKind }) {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const surrounding = useFrame()?.kind
  const id = useId()
  const { action, retry } = useRetry(id)

  const failing = useRef(new Set<string>())

  useEffect(() => {
    for (const { queryHash } of causesOf(error, queryClient.getQueryCache().findAll({ predicate: isFailedData }))) failing.current.add(queryHash)
  }, [queryClient, error])

  function isMissing({ queryHash, state }: Query) {
    return failing.current.has(queryHash) && (state.data === undefined || hasFailed(state))
  }

  async function reload() {
    startPageClock()
    const { pathname } = router.state.location
    const sessionChecked = await finished(() => queryClient.query(sessionQueryOptions()))
    if (!sessionChecked && surrounding !== 'narrow') return false
    const ofFrame = queryClient.getQueryCache().findAll({ predicate: isMissingInFrame })
    void finished(() => Promise.all(ofFrame.map((query) => query.fetch())))
    const missing = queryClient.getQueryCache().findAll({ predicate: isMissing })
    if (!(await finished(() => Promise.all(missing.map((query) => query.fetch()))))) return false
    if (router.state.location.pathname !== pathname) return false
    await loadBehindNotice(router)
    return !router.state.matches.some((match) => match.status === 'error')
  }

  return (
    <PageNotice title={translate('error-page-title')} ownFrame={ownFrame}>
      <p role="alert" className="mt-2 first:mt-0">
        {translate('error-unexpected')}
      </p>
      <ActionButton id={id} action={action} runningText="running-load" className="mt-6" onClick={() => retry(reload)}>
        {translate('error-retry')}
      </ActionButton>
    </PageNotice>
  )
}

function isFailedData(query: Query) {
  return hasFailed(query.state) && !holdsSession(query)
}

function isMissingInFrame(query: Query) {
  return query.getObserversCount() > 0 && isFailedData(query)
}

function causesOf(error: unknown, failed: Query[]) {
  const withThisError = failed.filter(({ state }) => state.error === error)
  return withThisError.length > 0 ? withThisError : failed.filter(({ state }) => state.status === 'success')
}
