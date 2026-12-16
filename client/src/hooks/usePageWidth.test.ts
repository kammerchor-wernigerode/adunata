import { describe, expect, it } from 'vitest'
import { edgeToEdgeClasses } from '@/hooks/usePageWidth'

describe('edge to edge classes', () => {
  it.each([
    ['reading', '@max-reading/page:'],
    ['listing', '@max-columns/page:'],
  ] as const)('of the %s width follow the breakpoint %s', (width, breakpoint) => {
    const variants = Object.values(edgeToEdgeClasses[width]).flatMap((value) => [...value.matchAll(/@max-[\w-]+\/page:/g)].map(([variant]) => variant))
    expect(variants.length).toBeGreaterThan(0)
    expect(new Set(variants)).toEqual(new Set([breakpoint]))
  })
})
