import type { Gathering, OverviewRow } from '@/api/generated/model'
import { DayLabels } from '@/components/DayLabels'
import { PresenceBar } from '@/components/PresenceBar'
import { addDays } from 'date-fns'
import { dayCount, formatPeriod, wallClock } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'

/** Shows the stated period as a presence bar across the days of the gathering and in words. Without a period the member is present throughout. While the rows are stacked, the labels of the days stand above the bar, because the head of the table is hidden. */
export function Period({ gathering, row }: { gathering: Gathering; row: OverviewRow }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  if (row.status === 'declined' || row.status === 'pending') return <span>–</span>
  const days = dayCount(gathering.firstDay, gathering.lastDay)
  const start = wallClock(`${gathering.firstDay}T00:00`)
  const span = addDays(start, days).getTime() - start.getTime()
  const share = (value: string | null | undefined, fallback: number) =>
    value ? Math.min(1, Math.max(0, (wallClock(value).getTime() - start.getTime()) / span)) : fallback
  const text = formatPeriod(row, days, locale, translate)
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <DayLabels firstDay={gathering.firstDay} lastDay={gathering.lastDay} className="hidden @max-columns:block" />
      <PresenceBar days={days} from={share(row.arrival, 0)} to={share(row.departure, 1)} tentative={row.status === 'tentative'} label={text} />
      <span aria-hidden="true">{text}</span>
      {row.outsideSpan && <span className="font-semibold">{translate('overview-outside-span')}</span>}
    </span>
  )
}
