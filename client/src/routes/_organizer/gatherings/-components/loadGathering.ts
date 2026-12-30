import type { QueryClient } from '@tanstack/react-query'
import { getGetGatheringQueryOptions } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { type RecordLoad, reportMissing } from '@/lib/missingRecords'
import { answeredData } from '@/lib/source'

export type GatheringLoad = RecordLoad<{ gatheringId: string }, { queryClient: QueryClient }>

export async function loadGathering(load: GatheringLoad): Promise<Gathering | undefined> {
  const gathering = await load.context.queryClient.query(getGetGatheringQueryOptions(Number(load.params.gatheringId)))
  if (gathering.status !== 404) return answeredData(gathering)
  reportMissing('gathering', load)
  return undefined
}
