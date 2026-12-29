import { useStore } from 'zustand'
import { persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'

type YearChoices = { choices: Record<string, boolean> }

export type YearStore = ReturnType<typeof createYearStore>

function isChoices(value: unknown): value is YearChoices['choices'] {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((open) => typeof open === 'boolean')
  )
}

function parseChoices(text: string): YearChoices | undefined {
  const choices: unknown = JSON.parse(text)
  return isChoices(choices) ? { choices } : undefined
}

function createYearStore(name: string) {
  const store = createStore<YearChoices>()(
    persist((): YearChoices => ({ choices: {} }), {
      name,
      storage: browserStorage(() => localStorage, { parse: parseChoices, format: ({ choices }) => JSON.stringify(choices) }),
    }),
  )
  followOtherTabs(store)
  return store
}

export const pastYears = createYearStore('adunata.past-years')
export const withoutProjectYears = createYearStore('adunata.past-years-without-project')
export const pastProjectYears = createYearStore('adunata.past-project-years')

export function useYearChoices(store: YearStore) {
  const choices = useStore(store, (state) => state.choices)

  function choose(year: string, open: boolean) {
    store.setState((state) => ({ choices: { ...state.choices, [year]: open } }))
  }

  return { isOpen: (year: string, index: number) => choices[year] ?? index === 0, choose }
}
