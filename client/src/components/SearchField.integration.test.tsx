// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EnglishLocalization } from '@/l10n/testing'
import { SearchField } from './SearchField'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderOn(platform: string) {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
  return render(
    <EnglishLocalization>
      <SearchField label="Search name" value="" onChange={() => {}} />
    </EnglishLocalization>,
  )
}

describe('search field', () => {
  it('takes the focus on Ctrl K outside macOS and keeps the browser from its own search', () => {
    const { container } = renderOn('Win32')
    const allowed = fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(allowed).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search name' }))
    expect(container.querySelector('kbd')?.textContent).toBe('Ctrl K')
  })

  it('takes the focus on ⌘ K on macOS and shows its hint', () => {
    const { container } = renderOn('MacIntel')
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(document.activeElement).not.toBe(screen.getByRole('searchbox'))
    fireEvent.keyDown(document, { key: 'K', metaKey: true })
    expect(document.activeElement).toBe(screen.getByRole('searchbox'))
    const hint = container.querySelector('kbd')!
    expect(hint.textContent).toBe('⌘ K')
    expect(hint.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows its label as placeholder', () => {
    renderOn('Linux x86_64')
    expect(screen.getByRole('searchbox').getAttribute('placeholder')).toBe('Search name')
  })

  it('shows a placeholder apart from its accessible name', () => {
    render(
      <EnglishLocalization>
        <SearchField label="Search members by name" placeholder="Search name" value="" onChange={() => {}} />
      </EnglishLocalization>,
    )
    const field = screen.getByRole('searchbox', { name: 'Search members by name' })
    expect(field.getAttribute('placeholder')).toBe('Search name')
  })
})
