// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TallyBar } from './TallyBar'

afterEach(cleanup)

describe('tally bar', () => {
  it('shows accepted, tentative and declined as shares of the total in this order', () => {
    const { container } = render(<TallyBar accepted={5} tentative={2} declined={2} total={14} />)
    const segments = [...container.querySelectorAll<HTMLElement>('[data-slot="tally"]')]
    expect(segments.map((segment) => segment.dataset.status)).toEqual(['accepted', 'tentative', 'declined'])
    expect(segments.map((segment) => Number.parseFloat(segment.style.flexBasis))).toEqual([35.7143, 14.2857, 14.2857])
  })

  it('leaves out an empty share, so no gap stands alone', () => {
    const { container } = render(<TallyBar accepted={3} tentative={0} declined={1} total={5} />)
    expect([...container.querySelectorAll<HTMLElement>('[data-slot="tally"]')].map((segment) => segment.dataset.status)).toEqual([
      'accepted',
      'declined',
    ])
  })

  it('is hidden from screen readers', () => {
    const { container } = render(<TallyBar accepted={1} tentative={1} declined={1} total={3} />)
    expect(container.querySelector('[data-slot="tally-bar"]')?.getAttribute('aria-hidden')).toBe('true')
  })
})
