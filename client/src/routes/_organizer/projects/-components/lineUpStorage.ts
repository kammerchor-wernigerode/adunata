const storageKey = 'adunata.line-up-open'

/** Whether the organizer left each group of the section "Line-up" open (`true`) or folded (`false`), by the id of its section or `none`. */
export type GroupChoices = Record<string, boolean>

/** The choices whose last write the storage refused. They stand in for the storage until the page reloads. */
let unsaved: GroupChoices | undefined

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
  if (unsaved) return unsaved
  try {
    return parseLineUpOpen(localStorage.getItem(storageKey))
  } catch {
    return {}
  }
}

export function storeLineUpOpen(choices: GroupChoices): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(choices))
    unsaved = undefined
  } catch {
    unsaved = choices
  }
}

/** Forgets the choices the storage refused, as a reload of the page does. */
export function forgetUnsavedLineUpOpen(): void {
  unsaved = undefined
}
