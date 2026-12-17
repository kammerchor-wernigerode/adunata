// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { EnglishLocalization } from '@/l10n/testing'
import { DayStrip } from './DayStrip'

afterEach(cleanup)

function strip(lastDay: string, cancelled = false) {
  const { container } = render(
    <EnglishLocalization>
      <main>
        <DayStrip firstDay="2027-07-05" lastDay={lastDay} cancelled={cancelled} />
      </main>
    </EnglishLocalization>,
  )
  const image = screen.getByRole('img')
  image.setAttribute('aria-label', image.getAttribute('aria-label')!.replace(/\s/g, ' '))
  const cells = Array.from(image.querySelectorAll('[data-slot="day"], [data-slot="length"]')).map((cell) => cell.textContent)
  return { container, image, cells }
}

describe('day strip', () => {
  it('shows one cell for a gathering of one day and names its date', async () => {
    const { container, image, cells } = strip('2027-07-05')
    expect(cells).toEqual(['Mon5'])
    expect(image.getAttribute('aria-label')).toBe('Monday, July 5, 2027')
    const results = await axe.run(container)
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it('shows one cell per day for a gathering of 3 days in a container without width', () => {
    expect(strip('2027-07-07').cells).toEqual(['Mon5', 'Tue6', 'Wed7'])
  })

  it('shows one cell per day for a gathering of 7 days', () => {
    const { image, cells } = strip('2027-07-11')
    expect(cells).toEqual(['Mon5', 'Tue6', 'Wed7', 'Thu8', 'Fri9', 'Sat10', 'Sun11'])
    expect(image.getAttribute('aria-label')).toBe('Monday, July 5 – Sunday, July 11, 2027')
  })

  for (const [lastDay, length, last] of [['2027-07-12', 8, 'Mon12'], ['2027-07-18', 14, 'Sun18'], ['2027-08-03', 30, 'Tue3']] as const) {
    it(`shows first day, number of days and last day for a gathering of ${length} days`, () => {
      expect(strip(lastDay).cells).toEqual(['Mon5', `${length} days`, last])
    })
  }

  it('strikes the days of a cancelled gathering and dashes its edge', () => {
    const { image } = strip('2027-07-07', true)
    expect(image.className).toContain('border-dashed')
    for (const day of image.querySelectorAll('[data-slot="day"]')) expect(day.className).toContain('line-through')
  })
})
