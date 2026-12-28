import { afterEach, describe, expect, it, vi } from 'vitest'
import german from '../../../server/locales/de.ftl?raw'
import english from '../../../server/locales/en.ftl?raw'
import examples from '../../../server/locales/time-examples.json'
import { createBundle, formatMessage, type Locale } from './bundle'
import { cityOf, formatDateTime, formatPeriod, formatTimes, type TimesForm } from './dates'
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


describe('start and end of a gathering with times', () => {
  const catalogs = { de: [createBundle('de', german), createBundle('en', english)], en: [createBundle('en', english)] }
  const catalogOf = (locale: Locale): Translate => (id, args) => formatMessage(catalogs[locale], id, args)
  const forms: TimesForm[] = ['compact', 'short', 'full']
  const written = (example: (typeof examples)[number], form: TimesForm, locale: Locale) => formatTimes(example, form, example.instanceTimeZone, catalogOf(locale))

  it.each(examples.map((example) => [example.name, example] as const))('reads like the server writes %s', (_, example) => {
    for (const locale of ['en', 'de'] as const) {
      expect(Object.fromEntries(forms.map((form) => [form, written(example, form, locale)]))).toEqual(example[locale])
    }
  })

  it('allows no line break before a time or between a day and its month', () => {
    for (const example of examples) {
      for (const text of forms.flatMap((form) => [written(example, form, 'en'), written(example, form, 'de')])) {
        expect(text).not.toMatch(/[ –]\d\d:/)
        expect(text).not.toMatch(/\d\. (Januar|März|Juni|Juli|Dezember)|(January|March|June|July|December) \d/)
      }
    }
  })

  it('names every time zone while the one of the instance is unknown', () => {
    expect(formatTimes(examples[1]!, 'compact', undefined, catalogOf('en'))).toContain('(both Berlin time)')
  })

  it('names a city in German only where its name differs', () => {
    expect(['Europe/Prague', 'Europe/Helsinki', 'America/New_York', 'America/North_Dakota/Center'].map((zone) => cityOf(zone, catalogOf('de')))).toEqual(['Prag', 'Helsinki', 'New York', 'Center, North Dakota'])
  })
})
