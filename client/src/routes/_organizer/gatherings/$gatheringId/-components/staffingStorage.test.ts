import { describe, expect, it } from 'vitest'
import { parseStaffingOpen } from './staffingStorage'

describe('parseStaffingOpen', () => {
  it('reads a stored choice', () => {
    expect(parseStaffingOpen('true')).toBe(true)
    expect(parseStaffingOpen('false')).toBe(false)
  })

  it('falls back to no choice for missing or invalid data', () => {
    for (const stored of [null, '', '1', '{"open":true}', 'TRUE']) expect(parseStaffingOpen(stored)).toBeNull()
  })
})
