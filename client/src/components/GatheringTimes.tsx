import { useGatheringTimes } from '@/hooks/useGatheringTimes'
import { withProbable } from '@/l10n/probable'
import { useLocale, useTranslate } from '@/l10n/translate'
import { blockSpan } from '@/lib/blockText'
import { dayOf, hasTimes, type MarkedDays } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'

export function GatheringTimes({ gathering, instanceTimeZone, className }: { gathering: MarkedDays; instanceTimeZone?: string; className?: string }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const times = useGatheringTimes(gathering, 'compact', instanceTimeZone)
  const { start, end, daysProbable } = gathering
  if (!hasTimes(gathering) && !daysProbable) return null
  const text = hasTimes(gathering) ? times : blockSpan(dayOf(start), dayOf(end), locale, translate('date-block-to'))
  return <p className={cn('min-h-lh wrap-anywhere', className)}>{withProbable(text, daysProbable, 'at-start', translate)}</p>
}
