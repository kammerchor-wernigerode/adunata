import { describe, expect, it } from 'vitest'
import { edgeToEdgeClasses } from '@/hooks/usePageWidth'

describe('edge to edge classes', () => {
  it.each(Object.entries(edgeToEdgeClasses))('of the %s width follow one breakpoint', (_, classes) => {
    const variants = Object.values(classes).flatMap((value) => [...value.matchAll(/@max-[\w-]+\/page:/g)].map(([variant]) => variant))
    expect(variants.length).toBeGreaterThan(0)
    expect(new Set(variants).size).toBe(1)
  })
})
