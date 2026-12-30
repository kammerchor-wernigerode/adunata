import { formatSpan, formatTimes, type TimesForm } from '@/l10n/dates'
import { withProbable, type Position } from '@/l10n/probable'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dayOf, hasTimes, type MarkedDays, type StartAndEnd } from '@/lib/dayOrTime'
import { useInstanceTimeZone } from './useInstanceTimeZone'

export function useGatheringTimes(gathering: StartAndEnd | undefined, form: TimesForm, instanceTimeZone?: string): string | undefined {
  const translate = useTranslate()
  const timed = gathering && hasTimes(gathering) ? gathering : undefined
  const { timeZone, pending } = useInstanceTimeZone(timed !== undefined && instanceTimeZone === undefined)
  return timed && !pending ? formatTimes(timed, form, instanceTimeZone ?? timeZone, translate) : undefined
}

export function useGatheringSpan(gathering: MarkedDays | undefined, position: Position, instanceTimeZone?: string): string {
  const translate = useTranslate()
  const { locale } = useLocale()
  const times = useGatheringTimes(gathering, 'short', instanceTimeZone)
  if (!gathering) return ''
  const span = hasTimes(gathering) ? (times ?? '') : formatSpan(dayOf(gathering.start), dayOf(gathering.end), locale)
  return withProbable(span, gathering.daysProbable, position, translate)
}
