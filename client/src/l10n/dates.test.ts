import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDateTime, formatPeriod } from './dates'
import type { Translate } from './translate'

const words = {
  de: { joint: 'bis', whole: 'ganzes Treffen' },
  en: { joint: 'to', whole: 'whole gathering' },
}

/** The texts of the catalog that a period uses, without reading the catalog. */
function translator(locale: keyof typeof words): Translate {
  const { joint, whole } = words[locale]
  return (id, args) => {
    if (id === 'overview-period') return `${String(args?.arrival)} ${joint} ${String(args?.departure)}`
    return id === 'overview-whole-gathering' ? whole : id
  }
}

describe('day and time', () => {
  it('names day, month, year and the time on a 24-hour clock in the language of the reader', () => {
    expect(formatDateTime('2026-12-16T17:04:00Z', 'de', 'Europe/Berlin')).toBe('16.12.2026, 18:04')
    expect(formatDateTime('2026-12-16T17:04:00Z', 'en', 'Europe/Berlin')).toBe('Dec 16, 2026, 18:04')
  })

  it('writes the hour after midnight as 00', () => {
    expect(formatDateTime('2026-12-15T23:05:00Z', 'de', 'Europe/Berlin')).toBe('16.12.2026, 00:05')
    expect(formatDateTime('2026-12-15T23:05:00Z', 'en', 'Europe/Berlin')).toBe('Dec 16, 2026, 00:05')
  })

  it('follows the daylight saving time of the time zone', () => {
    expect(formatDateTime('2027-07-01T16:30:00Z', 'de', 'Europe/Berlin')).toBe('01.07.2027, 18:30')
    expect(formatDateTime('2027-07-01T16:30:00Z', 'en', 'Europe/Berlin')).toBe('Jul 1, 2027, 18:30')
  })
})

describe('period in words', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('names weekday and time in a gathering of 3 days', () => {
    const period = { arrival: '2027-03-12T18:00', departure: '2027-03-14T15:00' }
    expect(formatPeriod(period, 3, 'de', translator('de'))).toBe('Fr., 18:00 bis So., 15:00')
    expect(formatPeriod(period, 3, 'en', translator('en'))).toBe('Fri 18:00 to Sun 15:00')
  })

  it('adds day and month in a gathering of 14 days', () => {
    const period = { arrival: '2027-07-11T10:00', departure: '2027-07-16T18:00' }
    expect(formatPeriod(period, 14, 'de', translator('de'))).toBe('So., 11. Juli, 10:00 bis Fr., 16. Juli, 18:00')
    expect(formatPeriod(period, 14, 'en', translator('en'))).toBe('Sun, July 11, 10:00 to Fri, July 16, 18:00')
  })

  it.each([
    { days: 3, expected: 'Sun 02:30 to Sun 15:00' },
    { days: 14, expected: 'Sun, March 28, 02:30 to Sun, March 28, 15:00' },
  ])('keeps a time that the time zone of the browser skips for daylight saving in a gathering of $days days', ({ days, expected }) => {
    vi.stubEnv('TZ', 'Europe/Berlin')
    expect(new Date(2027, 2, 28, 2, 30).getHours()).toBe(3)
    const period = { arrival: '2027-03-28T02:30', departure: '2027-03-28T15:00' }
    expect(formatPeriod(period, days, 'en', translator('en'))).toBe(expected)
  })

  it('reads as the whole gathering without arrival and departure', () => {
    expect(formatPeriod({ arrival: null, departure: null }, 14, 'de', translator('de'))).toBe('ganzes Treffen')
    expect(formatPeriod({}, 3, 'en', translator('en'))).toBe('whole gathering')
  })
})
