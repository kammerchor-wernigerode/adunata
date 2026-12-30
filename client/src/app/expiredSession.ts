import { hashKey, type QueryClient } from '@tanstack/react-query'
import type { AnyRouter } from '@tanstack/react-router'
import { forgetPage, isOrganizerPage, rememberPage } from '@/access/pageAfterSignIn'
import { noteLostChange, noteSessionEnd, useSessionEnd } from '@/access/sessionEnd'
import { getCurrentSessionQueryKey } from '@/api/generated/api'
import { onSignedOutAnswer, startNewSession } from '@/api/organizerRequest'
import { statusOf } from '@/lib/source'
import { clearStoredChoices } from '@/participation/invite/storedChoices'
import { resetOverviewView } from '@/participation/overviewStore'
import { resetMemberList } from '@/roster/memberListStore'

/** Opens the sign-in page once when the session ends while the client is open, and again when another navigation took its place and an answer 401 follows on a page of the organizer area. An answer 401 to a query other than the session, to a write or to a direct read shows it, and so does the session itself once it turns from 200 to 401. */
export function onExpiredSession(queryClient: QueryClient, router: AnyRouter) {
  const sessionHash = hashKey(getCurrentSessionQueryKey())
  let signedIn = false

  function end({ write }: { write: boolean }) {
    const isFirstReport = useSessionEnd.getState().cause === undefined
    if (isFirstReport) {
      noteSessionEnd('expired')
      rememberPage(router, router.latestLocation)
    }
    if (isFirstReport || isOrganizerPage(router, router.latestLocation.pathname)) void openSignIn(queryClient, router)
    if (write && useSessionEnd.getState().cause === 'expired') noteLostChange()
  }

  function followSession(status: number | undefined) {
    const ended = signedIn && status === 401
    signedIn = status === 200
    if (signedIn) followNewSession()
    else if (ended) end({ write: false })
    else if (status === 401) clearPersonalState()
  }

  onSignedOutAnswer(end)
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    const status = statusOf(event.action.data)
    if (event.query.queryHash === sessionHash) followSession(status)
    else if (status === 401) end({ write: false })
  })
}

function followNewSession() {
  if (useSessionEnd.getState().cause !== undefined) startNewSession()
  noteSessionEnd(undefined)
}

export function leaveSession(queryClient: QueryClient, router: AnyRouter) {
  noteSessionEnd('signedOut')
  forgetPage()
  return openSignIn(queryClient, router)
}

async function openSignIn(queryClient: QueryClient, router: AnyRouter) {
  clearPersonalState()
  if (router.latestLocation.pathname !== '/sign-in') await router.navigate({ to: '/sign-in' })
  if (statusOf(queryClient.getQueryData(getCurrentSessionQueryKey())) !== 401) await queryClient.resetQueries({ queryKey: getCurrentSessionQueryKey() })
  queryClient.removeQueries({ type: 'inactive' })
}

function clearPersonalState() {
  clearStoredChoices()
  resetMemberList()
  resetOverviewView()
}
