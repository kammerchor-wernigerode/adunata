import type { PersistStorage } from 'zustand/middleware'

type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

type StoredStore = {
  persist: { getOptions: () => { name?: string }; rehydrate: () => Promise<void> | void }
}

type StoredForm<State> = {
  parse: (text: string) => State | undefined
  format: (state: State) => string
  onRefusal?: () => void
}

export function browserStorage<State>(storage: () => BrowserStorage, { parse, format, onRefusal }: StoredForm<State>): PersistStorage<State> {
  let reporting = false

  function reportRefusal() {
    if (reporting) return
    reporting = true
    try {
      onRefusal?.()
    } finally {
      reporting = false
    }
  }

  function change(write: (storage: BrowserStorage) => void) {
    try {
      write(storage())
    } catch {
      reportRefusal()
    }
  }

  return {
    getItem: (name) => {
      try {
        const text = storage().getItem(name)
        const state = text === null ? undefined : parse(text)
        return state === undefined ? null : { state }
      } catch {
        return null
      }
    },
    setItem: (name, { state }) => {
      const text = format(state)
      change((target) => target.setItem(name, text))
    },
    removeItem: (name) => change((target) => target.removeItem(name)),
  }
}

export function followOtherTabs({ persist }: StoredStore): void {
  window.addEventListener('storage', ({ key }) => {
    if (key === persist.getOptions().name) void persist.rehydrate()
  })
}
