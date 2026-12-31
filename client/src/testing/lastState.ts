import { screen, waitFor, within } from '@testing-library/react'
import { expect } from 'vitest'

export const lastStateText = 'The server did not answer. You see the last state.'

export function lastStateWarnings(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('main [data-slot="alert"][data-variant="warning"]')].filter((alert) => alert.textContent.includes(lastStateText))
}

export async function lastStateWarning(): Promise<HTMLElement> {
  return waitFor(() => {
    const [warning, ...others] = lastStateWarnings()
    if (!warning) throw new Error('No warning about the last state stands')
    expect(others).toHaveLength(0)
    return warning
  })
}

export async function warningAbovePage(): Promise<HTMLElement> {
  const warning = await lastStateWarning()
  expect(warning.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  return warning
}

export async function warningBelow(heading: HTMLElement): Promise<HTMLElement> {
  const warning = await lastStateWarning()
  const headings = [...document.querySelectorAll('main :is(h1, h2, h3)')]
  expect(headings.findLast((candidate) => candidate.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(heading)
  return warning
}

export function retryIn(warning: HTMLElement): HTMLButtonElement {
  return within(warning).getByRole<HTMLButtonElement>('button', { name: 'Try again' })
}
