import { differenceInCalendarDays, getISODay, parseISO } from 'date-fns'
import type { ZonedTime } from '@/api/generated/model'
import { clockOf, dayOf } from '@/lib/dayOrTime'
import type { Translate } from './translate'

/** Formats an ISO date such as 2027-03-14 in the reader's language. The date stays the same day in every time zone, because it is parsed as local time. */
export function formatDay(isoDate: string, locale: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  return new Intl.DateTimeFormat(locale, options).format(parseISO(isoDate))
}

export function formatSpan(firstDay: string, lastDay: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).formatRange(
    parseISO(firstDay),
    parseISO(lastDay),
  )
}

/** Builds a local date from a wall-clock time such as 2027-03-14T18:00 without converting it between time zones. */
export function wallClock(value: string): Date {
  return parseISO(value)
}

function formatInUtc(value: string, locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(parseISO(`${value}Z`))
}

/** Formats a wall-clock time with weekday and time, such as "Fri 18:00". */
export function formatWallClock(value: string, locale: string) {
  return formatInUtc(value, locale, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

export function isKnownTimeZone(timeZone: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat(undefined, { timeZone }))
  } catch {
    return false
  }
}

export function formatDateTime(instant: string, locale: string, timeZone: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone }).format(parseISO(instant))
}

/** The number of days of a gathering from its first to its last day, both included. */
export function dayCount(firstDay: string, lastDay: string): number {
  return differenceInCalendarDays(parseISO(lastDay), parseISO(firstDay)) + 1
}

/** A moment of presence in words. Up to 7 days weekday and time name it, such as "Fr., 18:00". A longer gathering repeats its weekdays, so the day and the month follow, such as "So., 11. Juli, 10:00". */
export function formatMoment(value: string, days: number, locale: string): string {
  if (days <= 7) return formatWallClock(value, locale)
  const day = formatInUtc(value, locale, { weekday: 'short', day: 'numeric', month: 'long' })
  const time = formatInUtc(value, locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${day}, ${time}`
}

/** A period of presence in words, or the whole gathering when neither arrival nor departure is stated. */
export function formatPeriod(
  { arrival, departure }: { arrival?: string | null; departure?: string | null },
  days: number,
  locale: string,
  translate: Translate,
): string {
  if (!arrival && !departure) return translate('overview-whole-gathering')
  return translate('overview-period', {
    arrival: arrival ? formatMoment(arrival, days, locale) : translate('overview-period-start'),
    departure: departure ? formatMoment(departure, days, locale) : translate('overview-period-end'),
  })
}

export type TimesForm = 'compact' | 'short' | 'full'

export function cityOf(timeZone: string, translate: Translate): string {
  const id = `time-zone-city-${timeZone.replaceAll('/', '-')}`
  const known = translate(id)
  return known === id ? (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' ') : known
}

export function formatTimes({ start, end }: { start: ZonedTime; end: ZonedTime }, form: TimesForm, instanceTimeZone: string | undefined, translate: Translate): string {
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]
  const twoZones = start.timeZone !== end.timeZone
  const clock = (time: ZonedTime) => (twoZones ? translate('time-in-zone', { time: clockOf(time), zone: cityOf(time.timeZone, translate) }) : clockOf(time))

  function moment(id: string, day: string, time: string) {
    const date = parseISO(day)
    const weekday = form === 'full' ? translate(`weekday-${getISODay(date)}`) : translate('times-weekday-short', { weekday: translate(`weekday-short-${getISODay(date)}`) })
    return translate(id, { weekday, day: String(date.getDate()), month: translate(`month-${date.getMonth() + 1}`), year: String(date.getFullYear()), time })
  }

  function onOneDay() {
    const both = { start: clock(start), end: clock(end) }
    if (form === 'compact') return translate('times-one-day', both)
    const span = form === 'short' && !twoZones ? translate('times-one-day-span', both) : translate('times-one-day', both)
    return moment('times-moment-date', firstDay, span)
  }

  function overDays() {
    const compact = dayCount(firstDay, lastDay) <= 7 ? 'times-moment-weekday' : 'times-moment-day'
    const oneYear = firstDay.slice(0, 4) === lastDay.slice(0, 4)
    const [startId, endId] = form === 'compact' ? [compact, compact] : [oneYear ? 'times-moment-day' : 'times-moment-date', 'times-moment-date']
    return translate(form === 'short' ? 'times-span' : 'times-joined', { start: moment(startId, firstDay, clock(start)), end: moment(endId, lastDay, clock(end)) })
  }

  const times = firstDay === lastDay ? onOneDay() : overDays()
  return twoZones || start.timeZone === instanceTimeZone ? times : translate('times-in-zone', { times, zone: cityOf(start.timeZone, translate) })
}
