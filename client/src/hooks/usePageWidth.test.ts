import { describe, expect, it } from 'vitest'
import { edgeToEdgeClasses, type PageWidth } from '@/hooks/usePageWidth'

const breakpoints: Record<PageWidth, string> = { reading: '@max-reading/page:', listing: '@max-columns/page:' }

describe('edge to edge classes', () => {
  const cases = (Object.keys(edgeToEdgeClasses) as PageWidth[]).flatMap((width) => Object.keys(edgeToEdgeClasses[width]).map((key) => [width, key] as const))

  it.each(cases)('of the %s width in %s follow its breakpoint', (width, key) => {
    const value = edgeToEdgeClasses[width][key as keyof (typeof edgeToEdgeClasses)[PageWidth]]
    const variants = value.split(/\s+/).filter((name) => name.startsWith('@'))
    expect(variants.length).toBeGreaterThan(0)
    for (const variant of variants) expect(variant.startsWith(breakpoints[width]), `${variant} starts with ${breakpoints[width]}`).toBe(true)
  })
})
