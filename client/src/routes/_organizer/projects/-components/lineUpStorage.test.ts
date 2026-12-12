import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseLineUpOpen, readLineUpOpen, storeLineUpOpen } from './lineUpStorage'

/** A storage of the device that keeps its values in memory. */
function memoryStorage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) }
}

/** A storage of the device that the browser blocks. */
const blockedStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('parseLineUpOpen', () => {
  it('reads the choice of each group', () => {
    expect(parseLineUpOpen('{"2":true,"none":false}')).toEqual({ 2: true, none: false })
  })

  it('falls back to no choice for missing or invalid data', () => {
    for (const stored of [null, '', 'true', 'null', '[true]', '{"2":"true"}', '{"2":true,"3":1}', '{']) expect(parseLineUpOpen(stored)).toEqual({})
  })
})

describe('stored choices', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads what it stored under its key', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    storeLineUpOpen({ 2: true })
    expect(storage.getItem('adunata.line-up-open')).toBe('{"2":true}')
    expect(readLineUpOpen()).toEqual({ 2: true })
  })

  it('keeps the choices in memory while the storage is blocked', () => {
    vi.stubGlobal('localStorage', blockedStorage)
    expect(() => storeLineUpOpen({ 2: true })).not.toThrow()
    expect(readLineUpOpen()).toEqual({ 2: true })
  })
})
