import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { PageFrame } from '@/app/PageFrame'
import { aheadOfPress } from '@/lib/aheadOfPress'
import { pageClockRuns, untilPageAppears } from '@/lib/pageClock'
import { answeredData } from '@/lib/source'

/** Shows organizer pages only with a valid session and sends everyone else to the sign-in page. */
export const Route = createFileRoute('/_organizer')({
  beforeLoad: async ({ context, preload }) => {
    const queryClient = preload ? aheadOfPress(context.queryClient) : context.queryClient
    const options = sessionQueryOptions()
    const known = queryClient.getQueryData(options.queryKey)?.status === 200
    const check = queryClient.query(options)
    const session = await (known && !preload && pageClockRuns() ? Promise.race([check, untilPageAppears()]) : check)
    if (session && !answeredData(session)) throw redirect({ to: '/sign-in' })
    return { queryClient }
  },
  component: OrganizerArea,
})

function OrganizerArea() {
  return (
    <PageFrame kind="organizer">
      <Outlet />
    </PageFrame>
  )
}
