import type { GatheringList } from '@/api/generated/model'

export type UsedValue = { value: string; count: number }

const mostSuggestions = 5

const key = (value: string) => value.toLocaleLowerCase()

function countValues(values: string[], locale: string): UsedValue[] {
  const byAlphabet = new Intl.Collator(locale, { caseFirst: 'upper' }).compare
  const byCount = (a: UsedValue, b: UsedValue) => b.count - a.count || byAlphabet(a.value, b.value)
  const spellings = new Map<string, number>()
  for (const value of values) spellings.set(value, (spellings.get(value) ?? 0) + 1)
  const joined = new Map<string, UsedValue>()
  const mostFrequentFirst = Array.from(spellings, ([value, count]) => ({ value, count })).toSorted(byCount)
  for (const spelling of mostFrequentFirst) {
    const known = joined.get(key(spelling.value))
    if (known) known.count += spelling.count
    else joined.set(key(spelling.value), spelling)
  }
  return [...joined.values()].toSorted(byCount)
}

export function usedValues({ upcoming, past }: Pick<GatheringList, 'upcoming' | 'past'>, locale: string, editedId?: number): { titles: UsedValue[]; places: UsedValue[] } {
  const gatherings = [...upcoming, ...past].map(({ gathering }) => gathering).filter(({ id }) => id !== editedId)
  return {
    titles: countValues(gatherings.map(({ title }) => title), locale),
    places: countValues(
      gatherings.flatMap(({ places }) => places).filter((place) => !place.includes(',')),
      locale,
    ),
  }
}

function startsWord(value: string, wanted: string): boolean {
  return [...value.matchAll(/(?<![\p{L}\p{M}\p{N}])./gu)].some(({ index }) => value.startsWith(wanted, index))
}

function holdsInOrder(value: string, wanted: string): boolean {
  let from = 0
  for (const character of wanted) {
    const at = value.indexOf(character, from)
    if (at < 0) return false
    from = at + character.length
  }
  return true
}

function distance(value: string, wanted: string): number {
  if (value.startsWith(wanted)) return 0
  if (startsWord(value, wanted)) return 1
  if (value.includes(wanted)) return 2
  return holdsInOrder(value, wanted) ? 3 : Infinity
}

export function suggestionsFor(typed: string, used: UsedValue[], chosen: string[]): string[] {
  const wanted = key(typed.trim())
  if (!wanted) return []
  const left = new Set(chosen.map(key))
  return used
    .filter(({ value }) => !left.has(key(value)))
    .map(({ value }) => ({ value, distance: distance(key(value), wanted) }))
    .filter((found) => found.distance < Infinity)
    .toSorted((a, b) => a.distance - b.distance)
    .slice(0, mostSuggestions)
    .map(({ value }) => value)
}
