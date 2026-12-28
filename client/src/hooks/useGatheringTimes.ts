import { formatSpan, formatTimes, type TimesForm } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dayOf, hasTimes, type StartAndEnd } from '@/lib/dayOrTime'
import { useInstanceTimeZone } from './useInstanceTimeZone'

export function useGatheringTimes(gathering: StartAndEnd | undefined, form: TimesForm, instanceTimeZone?: string): string | undefined {
  const translate = useTranslate()
  const timed = gathering && hasTimes(gathering) ? gathering : undefined
  const { timeZone, pending } = useInstanceTimeZone(timed !== undefined && instanceTimeZone === undefined)
  return timed && !pending ? formatTimes(timed, form, instanceTimeZone ?? timeZone, translate) : undefined
}

export function useGatheringSpan(gathering: StartAndEnd | undefined, instanceTimeZone?: string): string {
  const { locale } = useLocale()
  const times = useGatheringTimes(gathering, 'short', instanceTimeZone)
  if (times !== undefined) return times
  return gathering && !hasTimes(gathering) ? formatSpan(dayOf(gathering.start), dayOf(gathering.end), locale) : ''
}
