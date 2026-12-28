import { addDays } from 'date-fns'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { PresenceBar } from '@/participation/PresenceBar'
import { dayCount, wallClock } from '@/l10n/dates'
import { dayOf } from '@/lib/dayOrTime'

/** The stated period as a presence bar across the days of the gathering, named by the period in words. Without a period the member is present throughout. */
export function Period({ gathering, row, label }: { gathering: Gathering; row: OverviewRow; label: string }) {
  const days = dayCount(dayOf(gathering.start), dayOf(gathering.end))
  const start = wallClock(`${dayOf(gathering.start)}T00:00`)
  const span = addDays(start, days).getTime() - start.getTime()
  const share = (value: string | null | undefined, fallback: number) =>
    value ? Math.min(1, Math.max(0, (wallClock(value).getTime() - start.getTime()) / span)) : fallback
  return <PresenceBar days={days} from={share(row.arrival, 0)} to={share(row.departure, 1)} tentative={row.status === 'tentative'} label={label} />
}
