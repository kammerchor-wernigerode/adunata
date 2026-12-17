// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EnglishLocalization } from '@/l10n/testing'
import { DayLabels } from './DayLabels'

afterEach(cleanup)

describe('day labels', () => {
  it('name only the first and the last day of a gathering of 14 days in a container without width', () => {
    const { container } = render(
      <EnglishLocalization>
        <DayLabels firstDay="2027-07-05" lastDay="2027-07-18" />
      </EnglishLocalization>,
    )
    const labels = container.querySelector('[data-slot="day-labels"]')!.children
    expect([...labels].map((label) => label.textContent)).toEqual(['5', '18'])
  })
})
