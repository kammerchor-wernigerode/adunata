import { describe, expect, it } from 'vitest'
import { momentOf, offsetAt, offsetTextAt } from './timeZoneOffset'

describe('offset of a time on the wall', () => {
  it.each([
    ['winter east of UTC', 'Europe/Berlin', '2027-01-12T18:00', 60],
    ['summer east of UTC', 'Europe/Berlin', '2027-07-05T18:00', 120],
    ['a skipped time east of UTC', 'Europe/Berlin', '2027-03-28T02:30', 60],
    ['a repeated time east of UTC', 'Europe/Berlin', '2027-10-31T02:30', 120],
    ['the first time after the gap', 'Europe/Berlin', '2027-03-28T03:00', 120],
    ['winter west of UTC', 'America/New_York', '2027-01-12T18:00', -300],
    ['summer west of UTC', 'America/New_York', '2027-07-05T18:00', -240],
    ['a skipped time west of UTC', 'America/New_York', '2027-03-14T02:30', -300],
    ['a repeated time west of UTC', 'America/New_York', '2027-11-07T01:30', -240],
    ['the last time before the gap', 'America/New_York', '2027-03-14T01:59', -300],
  ])('%s', (_, timeZone, wallClock, offset) => {
    expect(offsetAt(timeZone, wallClock)).toBe(offset)
  })

  it('has none in a zone that the browser does not know', () => {
    expect(offsetAt('Europe/Wernigerode', '2027-03-12T18:00')).toBeUndefined()
    expect(momentOf('Europe/Wernigerode', '2027-03-12T18:00')).toBeUndefined()
    expect(offsetTextAt('Europe/Wernigerode', '2027-03-12T18:00')).toBeUndefined()
  })

  it('compares two zones as moments', () => {
    expect(momentOf('Europe/Lisbon', '2027-03-12T17:30')).toBeGreaterThan(momentOf('Europe/Berlin', '2027-03-12T18:00')!)
  })

  it('reads with hours and with minutes only where the zone has them', () => {
    expect(['Europe/Helsinki', 'Asia/Kolkata', 'America/New_York', 'UTC'].map((timeZone) => offsetTextAt(timeZone, '2027-03-12T18:00'))).toEqual(['UTC+2', 'UTC+5:30', 'UTC-5', 'UTC+0'])
  })
})
