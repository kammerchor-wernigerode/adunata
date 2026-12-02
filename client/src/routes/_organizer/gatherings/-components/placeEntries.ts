/** The field of the places: its entries, the typed text and where an opened entry returns to. */
export type PlaceEntries = {
  places: string[]
  typed: string
  openedAt: number | null
}

/** What a commit added and what it kept back because the list already holds it. */
export type Committed = {
  entries: PlaceEntries
  added: string[]
  doubled: string[]
}

const key = (place: string) => place.toLocaleLowerCase()

/** Turns the typed text into entries, one per part between commas. Parts the list holds stay typed. Repeats inside the text fall away. */
export function commit(entries: PlaceEntries): Committed {
  const wanted = entries.typed
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (!wanted.length) return { entries: { ...entries, typed: '', openedAt: null }, added: [], doubled: [] }
  const known = new Set(entries.places.map(key))
  const doubled = wanted.filter((part) => known.has(key(part)))
  const added = wanted.filter((part) => !known.has(key(part)) && known.add(key(part)))
  const at = entries.openedAt ?? entries.places.length
  const places = entries.places.toSpliced(at, 0, ...added)
  return {
    entries: { places, typed: doubled.join(', '), openedAt: doubled.length ? at + added.length : null },
    added,
    doubled,
  }
}

/** Whether typed text with a comma should become entries now. Text whose parts the list all holds waits, so a repeated place does not flicker. */
export function endsPlace(entries: PlaceEntries): boolean {
  const known = new Set(entries.places.map(key))
  return entries.typed.includes(',') && !entries.typed.split(',').every((part) => known.has(key(part.trim())))
}

/** Opens the entry at the index as typed text, after committing what was typed. Returns null when typed text stays because the list holds it. */
export function open(entries: PlaceEntries, index: number): { entries: PlaceEntries; place: string } | null {
  if (entries.typed.trim()) return null
  const place = entries.places[index]
  if (place === undefined) return null
  return { entries: { places: entries.places.toSpliced(index, 1), typed: place, openedAt: index }, place }
}

/** Removes the entry of the place and returns where it stood. */
export function remove(entries: PlaceEntries, place: string): { entries: PlaceEntries; index: number } {
  const index = entries.places.indexOf(place)
  const openedAt = entries.openedAt !== null && entries.openedAt > index ? entries.openedAt - 1 : entries.openedAt
  return { entries: { ...entries, places: entries.places.toSpliced(index, 1), openedAt }, index }
}
