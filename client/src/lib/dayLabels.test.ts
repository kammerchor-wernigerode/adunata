import { addDays } from 'date-fns'
import { describe, expect, it } from 'vitest'
import { chooseDayLabels, labelWidth } from './dayLabels'

function days(first: string, count: number): Date[] {
  return Array.from({ length: count }, (_, index) => addDays(new Date(`${first}T12:00`), index))
}

describe('labels of the days above a presence bar', () => {
  it('names every day of a gathering up to 7 days', () => {
    expect(chooseDayLabels(days('2027-07-05', 1), 10.5)).toEqual([0])
    expect(chooseDayLabels(days('2027-07-05', 7), 10.5)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('names the first day, each Monday and the last day of 5 to 18 July', () => {
    const july = days('2027-07-05', 14)
    expect(chooseDayLabels(july, 21).map((index) => `${july[index]!.getDate()}.`)).toEqual(['5.', '12.', '18.'])
  })

  it('keeps the first and the last of 30 days on a narrow bar and lets no labels touch', () => {
    const month = days('2027-07-01', 30)
    for (const width of [10.5, 21]) {
      const chosen = chooseDayLabels(month, width)
      expect(chosen[0]).toBe(0)
      expect(chosen.at(-1)).toBe(29)
      const centres = chosen.map((index) => ((index + 0.5) * width) / 30)
      for (let label = 1; label < centres.length; label++) {
        expect(centres[label]! - centres[label - 1]!).toBeGreaterThanOrEqual(labelWidth)
      }
    }
  })
})
