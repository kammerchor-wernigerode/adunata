import { eachDayOfInterval, parseISO } from 'date-fns'
import type { CSSProperties } from 'react'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useLocale, useTranslate } from '@/l10n/translate'
import { chooseDayLabels } from '@/lib/dayLabels'
import { cn } from '@/lib/utils'

/** The labels of the days above presence bars, each centred above its day. Up to 7 days name the weekday, a longer gathering the day of the month of the first day, each Monday and the last day, as many as the measured width leaves room for. A label near an end of the bar moves inwards just enough to stay above the bar. Screen readers skip them, because each bar names its period. */
export function DayLabels({ firstDay, lastDay, className }: { firstDay: string; lastDay: string; className?: string }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const [measure, width] = useWidthInRem()
  const days = eachDayOfInterval({ start: parseISO(firstDay), end: parseISO(lastDay) })
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const name = (day: Date) => (days.length <= 7 ? weekday.format(day) : translate('day-of-month', { day: day.getDate() }))
  const chosen = width > 0 || days.length <= 7 ? chooseDayLabels(days, width) : [0, days.length - 1]
  return (
    <span
      ref={measure}
      aria-hidden="true"
      data-slot="day-labels"
      className={cn('presence-width relative block h-4 text-xs leading-4 font-normal text-muted-foreground', className)}
      style={{ '--days': days.length } as CSSProperties}
    >
      {chosen.map((index) => (
        <span
          key={days[index]?.toISOString()}
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
          style={{ left: `clamp(1em, ${((index + 0.5) / days.length) * 100}%, calc(100% - 1em))` }}
        >
          {days[index] && name(days[index])}
        </span>
      ))}
    </span>
  )
}
