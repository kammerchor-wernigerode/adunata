// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { Alert } from '@/components/ui/alert'
import { FieldError } from '@/components/ui/field'

afterEach(cleanup)

const signs = { error: 'lucide-circle-alert', warning: 'lucide-triangle-alert', success: 'lucide-circle-check' } as const

describe('alert', () => {
  for (const [variant, sign] of Object.entries(signs) as [keyof typeof signs, string][]) {
    it(`shows the ${variant} with its hidden sign and without a role of its own`, async () => {
      const { container } = render(
        <main>
          <Alert variant={variant}>The gathering was saved.</Alert>
        </main>,
      )
      const alert = container.querySelector('[data-slot="alert"]')!
      expect(alert.getAttribute('role')).toBeNull()
      const icon = alert.querySelector('svg')!
      expect(icon.getAttribute('class')).toContain(sign)
      expect(icon.getAttribute('aria-hidden')).toBe('true')
      expect(alert.textContent).toBe('The gathering was saved.')
      const results = await axe.run(container)
      expect(results.violations.map((violation) => violation.id)).toEqual([])
    })
  }

  it('marks the message of a field with the hidden error sign', () => {
    const { container } = render(<FieldError errors={[{ message: 'Enter a title.' }]} />)
    const message = container.querySelector('[data-slot="field-error"]')!
    expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(message.querySelector('svg')?.getAttribute('class')).toContain('text-destructive')
    expect(message.className).not.toContain('text-destructive')
    expect(message.textContent).toBe('Enter a title.')
  })
})
