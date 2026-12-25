import { useReadSettings } from '@/api/generated/api'
import { dataOf, failedToLoad } from '@/lib/dataOf'

export function useSettings() {
  const query = useReadSettings({ query: { refetchOnWindowFocus: false, refetchOnReconnect: false } })
  const failed = failedToLoad(query)
  return { failed, loaded: failed ? undefined : dataOf(query.data), refetch: query.refetch }
}
