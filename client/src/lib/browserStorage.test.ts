import { describe, expect, it, vi } from 'vitest'
import { persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'
import { browserStorage } from './browserStorage'

type Open = { open: boolean }

const key = 'adunata.test'

function parseOpen(text: string): Open | undefined {
  const open: unknown = JSON.parse(text)
  return typeof open === 'boolean' ? { open } : undefined
}

function memoryStorage(stored?: string) {
  const values = new Map(stored === undefined ? [] : [[key, stored]])
  return {
    getItem: (name: string) => values.get(name) ?? null,
    setItem: (name: string, value: string) => void values.set(name, value),
    removeItem: (name: string) => void values.delete(name),
  }
}

function refuse(): never {
  throw new Error('refused')
}

function openStore(storage: Parameters<typeof browserStorage>[0], onRefusal?: () => void) {
  return createStore<Open>()(
    persist((): Open => ({ open: false }), {
      name: key,
      storage: browserStorage(storage, { parse: parseOpen, format: ({ open }) => String(open), onRefusal }),
    }),
  )
}

describe('storage of the browser behind a store', () => {
  it('gives a new store the value that an earlier one wrote', () => {
    const storage = memoryStorage()
    openStore(() => storage).setState({ open: true })
    expect(storage.getItem(key)).toBe('true')
    expect(openStore(() => storage).getState()).toEqual({ open: true })
  })

  it.each(['not json', '"true"', 'null', ''])('starts with the default when the storage holds %j', (stored) => {
    expect(openStore(() => memoryStorage(stored)).getState()).toEqual({ open: false })
  })

  it.each([
    ['the storage is full', () => ({ ...memoryStorage('false'), setItem: refuse })],
    ['the browser blocks the storage', refuse],
  ])('keeps the value in memory and reports the refusal when %s', (_, storage) => {
    const onRefusal = vi.fn<() => void>()
    const store = openStore(storage, onRefusal)
    expect(onRefusal).not.toHaveBeenCalled()
    store.setState({ open: true })
    expect(store.getState()).toEqual({ open: true })
    expect(onRefusal).toHaveBeenCalledOnce()
  })

  it('lets a store record the refusal in its own state', () => {
    const store = openStore(refuse, () => store.setState({ open: false }))
    store.setState({ open: true })
    expect(store.getState()).toEqual({ open: false })
  })

  it('does not take an error of the store for a refusal', () => {
    const onRefusal = vi.fn<() => void>()
    const { setItem } = browserStorage<Open>(() => memoryStorage(), { parse: parseOpen, format: refuse, onRefusal })
    expect(() => setItem(key, { state: { open: true } })).toThrow('refused')
    expect(onRefusal).not.toHaveBeenCalled()
  })
})
