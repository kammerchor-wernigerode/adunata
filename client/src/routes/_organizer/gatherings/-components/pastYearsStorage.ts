import { useState } from 'react'

/** Whether the organizer left each year open (`true`) or closed (`false`), by year. */
export type YearChoices = Record<string, boolean>

/** The order of the gathering list. */
export type GatheringOrder = 'project' | 'date'

/** The key of the open years of the list by date. */
export const pastYearsKey = 'adunata.past-years'
/** The key of the open years of the section "Without project". */
export const withoutProjectYearsKey = 'adunata.past-years-without-project'
/** The key of the open years of the section "Past projects". */
export const pastProjectYearsKey = 'adunata.past-project-years'
const orderKey = 'adunata.gathering-order'

function isYearChoices(value: unknown): value is YearChoices {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((open) => typeof open === 'boolean')
  )
}

function readYearChoices(key: string): YearChoices {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    return isYearChoices(stored) ? stored : {}
  } catch {
    return {}
  }
}

function storeYearChoices(key: string, choices: YearChoices): void {
  try {
    localStorage.setItem(key, JSON.stringify(choices))
  } catch {
    // The choices then last only until the page reloads.
  }
}

/** The open years under a key of the device. A year without a remembered choice is open only if it comes first. */
export function useYearChoices(key: string) {
  const [choices, setChoices] = useState(() => readYearChoices(key))

  function choose(year: string, open: boolean) {
    const next = { ...choices, [year]: open }
    setChoices(next)
    storeYearChoices(key, next)
  }

  return { isOpen: (year: string, index: number) => choices[year] ?? index === 0, choose }
}

/** The remembered order, "By project" unless the device remembers "By date". */
export function readOrder(): GatheringOrder {
  try {
    return localStorage.getItem(orderKey) === 'date' ? 'date' : 'project'
  } catch {
    return 'project'
  }
}

export function storeOrder(order: GatheringOrder): void {
  try {
    localStorage.setItem(orderKey, order)
  } catch {
    // The order then lasts only until the page reloads.
  }
}
