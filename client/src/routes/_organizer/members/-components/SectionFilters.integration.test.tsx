// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EnglishLocalization } from '@/l10n/testing'
import { measuredWidth } from '@/testing/wideContainers'
import { SectionFilters } from './SectionFilters'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement.style.fontSize = ''
})

describe('section filters', () => {
  it('stand open in a wide container as soon as the render returns, before any observer reports', () => {
    document.documentElement.style.fontSize = '16px'
    measuredWidth(() => 1280)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    render(
      <EnglishLocalization>
        <SectionFilters members={[]} sections={[{ id: 1, name: 'Alto' }]} chosen={[]} onChange={() => {}} />
      </EnglishLocalization>,
    )
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
    expect(screen.getByRole('toolbar', { name: 'Sections' })).toBeTruthy()
  })

  it('keep the trigger "More filters" on the page colour while it is disabled', () => {
    document.documentElement.style.fontSize = '16px'
    measuredWidth(() => 390)
    render(
      <EnglishLocalization>
        <SectionFilters members={[]} sections={[{ id: 1, name: 'Alto' }]} chosen={[]} onChange={() => {}} />
      </EnglishLocalization>,
    )
    expect(screen.getByRole('button', { name: /^More filters/ }).classList).toContain('disabled:bg-background')
  })
})
