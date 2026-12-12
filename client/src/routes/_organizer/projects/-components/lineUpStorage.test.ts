import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetLineUpOpenInMemory, parseLineUpOpen, readLineUpOpen, storeLineUpOpen } from './lineUpStorage'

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
  beforeEach(() => forgetLineUpOpenInMemory())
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
    expect(readLineUpOpen()).toEqual({})
    expect(() => storeLineUpOpen({ 3: false })).not.toThrow()
    expect(readLineUpOpen()).toEqual({ 3: false })
  })

  it('keeps its memory apart from the objects of its callers', () => {
    vi.stubGlobal('localStorage', blockedStorage)
    const choices = { 2: true }
    storeLineUpOpen(choices)
    choices[2] = false
    readLineUpOpen()[3] = true
    expect(readLineUpOpen()).toEqual({ 2: true })
  })

  it('returns a copy of its memory when the storage can no longer be read', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    storeLineUpOpen({ 2: true })
    vi.stubGlobal('localStorage', blockedStorage)
    readLineUpOpen()[3] = true
    expect(readLineUpOpen()).toEqual({ 2: true })
  })

  it('falls back to the choices stored last when the storage can no longer be read', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    storeLineUpOpen({ 2: true })
    vi.stubGlobal('localStorage', blockedStorage)
    expect(readLineUpOpen()).toEqual({ 2: true })
  })

  it('keeps a refused choice over the stored one until a write succeeds', () => {
    const storage = memoryStorage()
    storage.setItem('adunata.line-up-open', '{"2":true}')
    vi.stubGlobal('localStorage', {
      getItem: storage.getItem,
      setItem: () => {
        throw new Error('full')
      },
    })
    storeLineUpOpen({ 2: false })
    expect(readLineUpOpen()).toEqual({ 2: false })
    vi.stubGlobal('localStorage', storage)
    storeLineUpOpen({ 4: true })
    expect(readLineUpOpen()).toEqual({ 4: true })
    storage.setItem('adunata.line-up-open', '{"5":true}')
    expect(readLineUpOpen()).toEqual({ 5: true })
  })
})
