import { describe, expect, it } from 'vitest'
import { gatheringProblems, problemOf, timeProblems } from './gatheringProblems'
import { emptyValues } from './gatheringValues'

const today = '2027-03-10'
const times = (startTime: string, endTime: string, lastDay = today) => ({ ...emptyValues([]), firstDay: today, lastDay, startTime, endTime })
const codes = (problems: ReturnType<typeof timeProblems>) => problems.map(({ field, code }) => `${field} ${code}`)

describe('values of a gathering that cannot be saved', () => {
  it.each([
    ['both empty', '', '', undefined, ['firstDay required', 'lastDay required']],
    ['first day empty', '', '2027-03-12', undefined, ['firstDay required']],
    ['first day today', '2027-03-10', '2027-03-10', undefined, []],
    ['first day yesterday', '2027-03-09', '2027-03-12', undefined, ['firstDay firstDayInPast']],
    ['stored first day in the past', '2027-03-08', '2027-03-12', '2027-03-08', []],
    ['another past day than the stored one', '2027-03-09', '2027-03-12', '2027-03-08', ['firstDay firstDayInPast']],
    ['last day before the first', '2027-03-12', '2027-03-11', undefined, ['lastDay beforeFirstDay']],
  ])('%s', (_, firstDay, lastDay, stored, problems) => {
    expect(gatheringProblems({ ...emptyValues([]), title: 'Probe', places: ['Halle'], firstDay, lastDay }, today, stored).map(({ field, code }) => `${field} ${code}`)).toEqual(problems)
  })

  it('takes a title that the server takes', () => {
    const values = { title: '\uFEFF', places: ['Halle'], firstDay: today, lastDay: today }
    expect(gatheringProblems(values, today, undefined)).toEqual([])
  })

  it('misses a blank title and places', () => {
    const values = { ...emptyValues([]), title: ' ', firstDay: today, lastDay: today }
    expect(gatheringProblems(values, today, undefined).map(({ field, code }) => `${field} ${code}`)).toEqual(['title required', 'places required'])
  })
})

describe('times of a gathering that cannot be saved', () => {
  const berlin = { start: 'Europe/Berlin', end: 'Europe/Berlin' }
  const typed = { start: false, end: false }

  it.each([
    ['none', '', '', berlin, []],
    ['only a start', '18:00', '', berlin, ['endTime timeRequired']],
    ['only an end', '', '18:00', berlin, ['startTime timeRequired']],
    ['end before start', '18:00', '15:00', berlin, ['endTime notAfterStart']],
    ['same moment', '18:00', '18:00', berlin, ['endTime notAfterStart']],
    ['later digits and earlier moment', '18:00', '18:30', { start: 'Europe/Lisbon', end: 'Europe/Berlin' }, ['endTime notAfterStartInZones']],
    ['earlier digits and later moment', '18:00', '17:30', { start: 'Europe/Berlin', end: 'Europe/Lisbon' }, []],
    ['a zone that the browser does not know', '18:00', '15:00', { start: 'Europe/Wernigerode', end: 'Europe/Wernigerode' }, []],
  ])('%s', (_, startTime, endTime, zones, problems) => {
    expect(codes(timeProblems(times(startTime, endTime), zones, typed))).toEqual(problems)
  })

  it('names a half-typed time instead of a missing one', () => {
    expect(codes(timeProblems(times('18:00', ''), berlin, { start: false, end: true }))).toEqual(['endTime incomplete'])
  })

  it('leaves the order to the days when the last day lies before the first', () => {
    expect(timeProblems(times('18:00', '15:00', '2027-03-09'), berlin, typed)).toEqual([])
  })

  it.each([
    ['start', 'firstDayInPast', 'firstDay firstDayInPast'],
    ['end', 'beforeFirstDay', 'lastDay beforeFirstDay'],
    ['end', 'unknownTimeZone', 'endZone unknownTimeZone'],
    ['start', 'timeRequired', 'startTime timeRequired'],
    ['end', 'notAfterStart', 'endTime notAfterStart'],
    ['title', 'required', 'title required'],
  ] as const)('finds the field of the form for %s %s', (field, code, expected) => {
    expect(codes([problemOf({ field, code }, berlin)])).toEqual([expected])
  })
})
