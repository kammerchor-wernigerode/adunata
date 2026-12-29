// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { reloadStores } from '@/testing/stores'
import { useStaffing } from './staffingStorage'

const key = 'adunata.staffing-open'

afterEach(() => localStorage.clear())

describe('stored fold of the staffing block', () => {
  it.each([
    ['true', true],
    ['false', false],
  ])('reads the stored choice %s', (stored, open) => {
    localStorage.setItem(key, stored)
    reloadStores()
    expect(useStaffing.getState().open).toBe(open)
  })

  it.each([undefined, '', '1', '{"open":true}', 'TRUE'])('falls back to no choice for %j', (stored) => {
    if (stored !== undefined) localStorage.setItem(key, stored)
    reloadStores()
    expect(useStaffing.getState().open).toBeNull()
  })
})
