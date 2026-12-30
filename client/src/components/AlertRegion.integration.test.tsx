// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlertRegion } from './AlertRegion'

it('stands empty before it gets a text that is there from the start, so a screen reader speaks it', async () => {
  render(<AlertRegion className="">Not loaded</AlertRegion>)
  const region = screen.getByRole('alert')
  expect(region.textContent).toBe('')
  await screen.findByText('Not loaded')
  expect(region.textContent).toBe('Not loaded')
})
