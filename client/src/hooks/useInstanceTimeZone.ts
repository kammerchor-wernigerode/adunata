import { useReadSettings } from '@/api/generated/api'

export function useInstanceTimeZone(): string | undefined {
  const { data: answer } = useReadSettings({ query: { refetchOnWindowFocus: false, refetchOnReconnect: false } })
  if (answer?.status !== 200) return undefined
  const timeZone = answer.data.settings.find(({ key }) => key === 'localization.time-zone')?.value
  return timeZone && isKnown(timeZone) ? timeZone : undefined
}

function isKnown(timeZone: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat(undefined, { timeZone }))
  } catch {
    return false
  }
}
