import type { PersistStorage } from 'zustand/middleware'

type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

type StoredForm<State> = {
  parse: (text: string) => State | undefined
  format: (state: State) => string
  onRefusal?: () => void
}

export function browserStorage<State>(storage: () => BrowserStorage, { parse, format, onRefusal }: StoredForm<State>): PersistStorage<State> {
  function change(write: (storage: BrowserStorage) => void) {
    try {
      write(storage())
    } catch {
      onRefusal?.()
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
    setItem: (name, { state }) => change((target) => target.setItem(name, format(state))),
    removeItem: (name) => change((target) => target.removeItem(name)),
  }
}
