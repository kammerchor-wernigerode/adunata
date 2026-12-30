import { createFileRoute, deepEqual, Outlet, redirect, trimPathRight } from '@tanstack/react-router'
import { sessionQueryOptions } from '@/access/useOrganizer'
import type { currentSessionResponse } from '@/api/generated/api'
import { PageFrame } from '@/app/PageFrame'
import { aheadOfPress } from '@/lib/aheadOfPress'
import { onShownPage } from '@/lib/onShownPage'
import { pageClockRuns, untilPageAppears } from '@/lib/pageClock'
import { answeredData } from '@/lib/source'

/** Shows organizer pages only with a valid session and sends everyone else to the sign-in page. */
export const Route = createFileRoute('/_organizer')({
  beforeLoad: async ({ context, location, matches, preload }) => {
    if (preload) {
      const queryClient = aheadOfPress(context.queryClient)
      signInWithoutSession(await queryClient.query(sessionQueryOptions()))
      return { queryClient, stays: false }
    }
    const page = context.shownPage()
    const stays = page?.pathname === trimPathRight(location.pathname)
    const sameEntry = stays && deepEqual(page.search, matches.at(-1)?.search)
    const queryClient = stays ? onShownPage(context.queryClient) : context.queryClient
    const options = sessionQueryOptions()
    const known = context.queryClient.getQueryData(options.queryKey)?.status === 200
    if (!known) {
      signInWithoutSession(await queryClient.query(options))
      return { queryClient, stays }
    }
    const checkingClient = pageClockRuns() ? queryClient : onShownPage(context.queryClient)
    await Promise.race([checkingClient.query(options).then(signInWithoutSession), ...longestWait(sameEntry, stays)])
    return { queryClient, stays }
  },
  component: OrganizerArea,
})

function signInWithoutSession(session: currentSessionResponse) {
  if (!answeredData(session)) throw redirect({ to: '/sign-in' })
}

function longestWait(sameEntry: boolean, stays: boolean): Promise<void>[] {
  if (sameEntry) return [Promise.resolve()]
  return stays && !pageClockRuns() ? [] : [untilPageAppears()]
}

function OrganizerArea() {
  return (
    <PageFrame kind="organizer">
      <Outlet />
    </PageFrame>
  )
}
