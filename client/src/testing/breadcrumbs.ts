import { screen, within } from '@testing-library/react'

export function breadcrumbs({ hidden = false } = {}): [text: string, target: string | null][] {
  const trail = screen.queryByRole('navigation', { name: 'Parent pages', hidden })
  if (!trail) return []
  return within(trail)
    .getAllByRole('listitem', { hidden })
    .map((step) => [step.textContent, within(step).queryByRole('link', { hidden })?.getAttribute('href') ?? null])
}
