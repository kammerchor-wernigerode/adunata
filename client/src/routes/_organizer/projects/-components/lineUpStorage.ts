const storageKey = 'adunata.line-up-open'

/** Whether the organizer left each group of the section "Line-up" open (`true`) or folded (`false`), by the id of its section or `none`. */
export type GroupChoices = Record<string, boolean>

/** The choices stored last, which stand in for a storage that the browser blocks until the page reloads. */
let lastStored: GroupChoices = {}

function isGroupChoices(value: unknown): value is GroupChoices {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((open) => typeof open === 'boolean')
  )
}

/** The stored choices, or none for missing or invalid data. */
export function parseLineUpOpen(stored: string | null): GroupChoices {
  try {
    const value: unknown = JSON.parse(stored ?? '{}')
    return isGroupChoices(value) ? value : {}
  } catch {
    return {}
  }
}

export function readLineUpOpen(): GroupChoices {
  try {
    return parseLineUpOpen(localStorage.getItem(storageKey))
  } catch {
    return lastStored
  }
}

export function storeLineUpOpen(choices: GroupChoices): void {
  lastStored = choices
  try {
    localStorage.setItem(storageKey, JSON.stringify(choices))
  } catch {
    // The choices then last only until the page reloads.
  }
}
