// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { TestLocalization } from '@/l10n/testing'
import { StatusBadge, type ResponseStatus } from './StatusBadge'

afterEach(cleanup)

const texts: Record<ResponseStatus, string> = {
  accepted: 'Accepted',
  tentative: 'Tentative',
  declined: 'Declined',
  pending: 'Pending',
}

describe('status badge', () => {
  for (const [status, text] of Object.entries(texts) as [ResponseStatus, string][]) {
    it(`names ${status} by its word alone next to a hidden round sign`, async () => {
      const { container } = render(
        <TestLocalization>
          <ul>
            <li>
              <StatusBadge status={status} />
            </li>
          </ul>
        </TestLocalization>,
      )
      const badge = container.querySelector('li > span')!
      const results = await axe.run(container)
      expect(results.violations.map((violation) => violation.id)).toEqual([])
      const sign = badge.firstElementChild!
      expect(sign.getAttribute('aria-hidden')).toBe('true')
      expect(sign.className).toContain('rounded-full')
      expect(badge.textContent).toBe(text)
      axe.setup(container)
      expect(axe.commons.text.accessibleText(badge as HTMLElement)).toBe(text)
      axe.teardown()
    })
  }
})
