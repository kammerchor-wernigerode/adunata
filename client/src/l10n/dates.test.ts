import { describe, expect, it } from 'vitest'
import { formatPeriod } from './dates'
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

describe('period in words', () => {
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

  it('reads as the whole gathering without arrival and departure', () => {
    expect(formatPeriod({ arrival: null, departure: null }, 14, 'de', translator('de'))).toBe('ganzes Treffen')
    expect(formatPeriod({}, 3, 'en', translator('en'))).toBe('whole gathering')
  })
})
