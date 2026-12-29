import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { PageFrame } from '@/app/PageFrame'
import { aheadOfPress } from '@/lib/aheadOfPress'
import { answeredData } from '@/lib/source'

/** Shows organizer pages only with a valid session and sends everyone else to the sign-in page. */
export const Route = createFileRoute('/_organizer')({
  beforeLoad: async ({ context, preload }) => {
    const queryClient = preload ? aheadOfPress(context.queryClient) : context.queryClient
    const session = await queryClient.query(sessionQueryOptions())
    if (!answeredData(session)) throw redirect({ to: '/sign-in' })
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
