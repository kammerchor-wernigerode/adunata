const storageKey = 'adunata.staffing-open'

/** The stored fold choice: `true` for unfolded, `false` for folded, `null` for no valid choice. */
export function parseStaffingOpen(stored: string | null): boolean | null {
  return stored === 'true' ? true : stored === 'false' ? false : null
}

export function readStaffingOpen(): boolean | null {
  try {
    return parseStaffingOpen(localStorage.getItem(storageKey))
  } catch {
    return null
  }
}

export function storeStaffingOpen(open: boolean): void {
  try {
    localStorage.setItem(storageKey, String(open))
  } catch {
    // The choice then lasts only until the page reloads.
  }
}
