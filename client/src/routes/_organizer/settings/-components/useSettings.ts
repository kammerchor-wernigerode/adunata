import { useReadSettings } from '@/api/generated/api'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { loadedData } from '@/lib/source'

export function useSettings() {
  const failedToLoad = useFailedToLoad()
  const query = useReadSettings({ query: { refetchOnWindowFocus: false, refetchOnReconnect: false } })
  const failed = failedToLoad(query)
  return { failed, loaded: failed ? undefined : loadedData(query), refetch: query.refetch }
}
