import { useReadSettings } from '@/api/generated/api'
import type { InstanceSettings } from '@/api/generated/model'
import { hasFailed } from '@/lib/dataOf'

export const settingsUntilFailure = {
  staleTime: ({ state }: { state: { status: string; data: unknown } }) => (hasFailed(state) ? 0 : Infinity),
}

export function instanceTimeZoneIn(settings: InstanceSettings | undefined): string | undefined {
  return settings?.settings.find(({ key }) => key === 'localization.time-zone')?.value ?? undefined
}

export function useInstanceTimeZone(needed = true) {
  const query = useReadSettings({ query: { ...settingsUntilFailure, enabled: needed } })
  const settings = query.data?.status === 200 ? query.data.data : undefined
  return { timeZone: instanceTimeZoneIn(settings), pending: needed && query.isPending, query }
}
