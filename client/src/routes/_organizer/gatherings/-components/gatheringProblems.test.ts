import { describe, expect, it } from 'vitest'
import { gatheringProblems } from './gatheringProblems'

const today = '2027-03-10'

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
    expect(gatheringProblems({ title: 'Probe', places: ['Halle'], firstDay, lastDay }, today, stored).map(({ field, code }) => `${field} ${code}`)).toEqual(problems)
  })

  it('takes a title that the server takes', () => {
    const values = { title: '\uFEFF', places: ['Halle'], firstDay: today, lastDay: today }
    expect(gatheringProblems(values, today, undefined)).toEqual([])
  })

  it('misses a blank title and places', () => {
    const values = { title: ' ', places: [], firstDay: today, lastDay: today }
    expect(gatheringProblems(values, today, undefined).map(({ field, code }) => `${field} ${code}`)).toEqual(['title required', 'places required'])
  })
})
