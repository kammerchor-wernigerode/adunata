import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_organizer/projects/$projectId/invite/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId', params, replace: true })
  },
})
