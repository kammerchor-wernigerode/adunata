import type { ComponentProps } from 'react'
import { eachDayOfInterval, parseISO } from 'date-fns'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useLocale, useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

/** The narrowest cell of a day in rem, below which the strip shows its short form. */
const narrowestCell = 2.5

/** The days of a gathering, one cell per day with weekday and day of the month. A gathering of more than 7 days, or a strip too narrow for a cell of 2.5rem per day, shows the first day, the number of days and the last day instead. A screen reader reads the strip as one image named with the dates. A cancelled gathering has a dashed edge and struck days. */
export function DayStrip({ firstDay, lastDay, cancelled = false, ...props }: Omit<ComponentProps<'div'>, 'children' | 'className'> & { firstDay: string; lastDay: string; cancelled?: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const [measure, width] = useWidthInRem()
  const days = eachDayOfInterval({ start: parseISO(firstDay), end: parseISO(lastDay) })
  const short = days.length > 7 || (days.length > 1 && width > 0 && width / days.length < narrowestCell)
  const [first, ...rest] = short ? [days[0], days.at(-1)] : days
  const full = new Intl.DateTimeFormat(locale, { dateStyle: 'full' })
  const name = full.formatRange(parseISO(firstDay), parseISO(lastDay))
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric' })

  function cell(day: Date | undefined) {
    if (!day) return null
    return (
      <span key={day.toISOString()} data-slot="day" className={cn('px-1 py-2', cancelled && 'line-through')}>
        {weekday.format(day)}
        <b className="block font-heading text-2xl font-(--font-weight-title) group-data-[many]/strip:text-lg">{date.format(day)}</b>
      </span>
    )
  }

  return (
    <div
      {...props}
      ref={measure}
      role="img"
      aria-label={name}
      data-many={days.length > 4 ? '' : undefined}
      data-short={short ? '' : undefined}
      className={cn(
        'group/strip grid min-w-0 auto-cols-[minmax(0,1fr)] grid-flow-col overflow-hidden divide-x divide-border rounded-lg border border-input bg-card text-center leading-tight',
        cancelled && 'border-dashed text-muted-foreground',
      )}
    >
      {cell(first)}
      {short && (
        <span data-slot="length" className="grid place-items-center px-1 py-2 text-muted-foreground">
          {translate('day-strip-length', { count: days.length })}
        </span>
      )}
      {rest.map(cell)}
    </div>
  )
}
