const storageKey = 'adunata.line-up-open'

/** Whether the organizer left each group of the section "Line-up" open (`true`) or folded (`false`), by the id of its section or `none`. */
export type GroupChoices = Record<string, boolean>

/** The choices stored last. They replace the storage while it refuses writes and when a read throws, until the page reloads. */
let remembered: GroupChoices = {}
/** Whether the storage refused the last write, so that it holds older choices than `remembered`. */
let refused = false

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
  if (refused) return { ...remembered }
  try {
    return parseLineUpOpen(localStorage.getItem(storageKey))
  } catch {
    return { ...remembered }
  }
}

export function storeLineUpOpen(choices: GroupChoices): void {
  remembered = { ...choices }
  try {
    localStorage.setItem(storageKey, JSON.stringify(choices))
    refused = false
  } catch {
    refused = true
  }
}

/** Forgets the choices kept in memory, as a reload of the page does. */
export function forgetLineUpOpenInMemory(): void {
  remembered = {}
  refused = false
}
