import type { ComponentProps } from 'react'
import { useGatheringTimes } from '@/hooks/useGatheringTimes'
import { withProbable } from '@/l10n/probable'
import { useLocale, useTranslate } from '@/l10n/translate'
import { blockSpan } from '@/lib/blockText'
import { dayOf, hasTimes, showsTimes, type MarkedDays } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'

export function GatheringTimes({ gathering, instanceTimeZone, className, ...props }: Omit<ComponentProps<'p'>, 'children'> & { gathering: MarkedDays; instanceTimeZone?: string }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const times = useGatheringTimes(gathering, 'compact', instanceTimeZone)
  const { start, end, daysProbable } = gathering
  if (!showsTimes(gathering)) return null
  const text = hasTimes(gathering) ? times : blockSpan(dayOf(start), dayOf(end), locale, translate('date-block-to'))
  return <p className={cn('min-h-lh wrap-anywhere', className)} {...props}>{withProbable(text, daysProbable, 'at-start', translate)}</p>
}
