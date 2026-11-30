// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { PresenceBar } from './PresenceBar'

afterEach(cleanup)

describe('presence bar', () => {
  for (const days of [1, 7, 8, 14, 30]) {
    it(`reads as one image named with the period across ${days} days`, async () => {
      const { container } = render(
        <main>
          <PresenceBar days={days} from={0.25} to={0.75} tentative={false} label="Fri 18:00 to Sun 15:00" />
        </main>,
      )
      const bar = screen.getByRole('img', { name: 'Fri 18:00 to Sun 15:00' })
      expect(bar.style.getPropertyValue('--days')).toBe(String(days))
      const results = await axe.run(container)
      expect(results.violations.map((violation) => violation.id)).toEqual([])
    })
  }

  it('hatches a tentative period', () => {
    render(<PresenceBar days={3} from={0} to={1} tentative label="whole gathering" />)
    expect(screen.getByRole('img').querySelector('[data-slot="presence"]')?.hasAttribute('data-tentative')).toBe(true)
  })
})
