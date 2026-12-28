import { screen, within } from '@testing-library/react'

export function breadcrumbs(): [text: string, target: string | null][] {
  const trail = screen.queryByRole('navigation', { name: 'Parent pages' })
  if (!trail) return []
  return within(trail)
    .getAllByRole('listitem')
    .map((step) => [step.textContent, within(step).queryByRole('link')?.getAttribute('href') ?? null])
}
