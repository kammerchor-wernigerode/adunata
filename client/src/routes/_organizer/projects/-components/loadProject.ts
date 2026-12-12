import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { getGetProjectQueryOptions } from '@/api/generated/api'
import { statusOf } from '@/lib/dataOf'

/** Loads a project into the cache and sends the organizer to the gathering list when no project has the id. */
export async function loadProject(queryClient: QueryClient, projectId: string) {
  const project = await queryClient.fetchQuery(getGetProjectQueryOptions(Number(projectId)))
  if (statusOf(project) === 404) throw redirect({ to: '/gatherings' })
}
