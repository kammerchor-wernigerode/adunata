import { useLocale, useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import { blockDays, blockMonths, blockSpan } from '@/lib/blockText'

/** The start of a gathering's row: the abbreviated month above the day or days. A span is named in words for screen readers. */
export function DateBlock({ firstDay, lastDay, cancelled }: { firstDay: string; lastDay: string; cancelled: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const span = firstDay !== lastDay
  return (
    <span
      role={span ? 'img' : undefined}
      aria-label={span ? blockSpan(firstDay, lastDay, locale, translate('date-block-to')) : undefined}
      className={cn(
        'rounded-lg border border-input px-0.5 py-1 text-center text-sm leading-tight',
        cancelled && 'border-dashed text-muted-foreground',
      )}
    >
      {blockMonths(firstDay, lastDay, locale)}
      <b className="block font-heading text-lg font-(--font-weight-title)">{blockDays(firstDay, lastDay, locale)}</b>
    </span>
  )
}
