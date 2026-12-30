import type { QueryClient } from '@tanstack/react-query'
import { getGetProjectQueryOptions } from '@/api/generated/api'
import { type RecordLoad, reportMissing } from '@/lib/missingRecords'
import { statusOf } from '@/lib/source'

type ProjectLoad = RecordLoad<{ projectId: string }, { queryClient: QueryClient }>

/** Loads a project into the cache and shows the page for a missing record when no project has the id. */
export async function loadProject(load: ProjectLoad, options: { staleTime?: number } = {}): Promise<void> {
  const project = await load.context.queryClient.fetchQuery({ ...getGetProjectQueryOptions(Number(load.params.projectId)), ...options })
  if (statusOf(project) === 404) reportMissing('project', load)
}
