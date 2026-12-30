import { defaultFilter } from 'cmdk'
import type { GatheringList } from '@/api/generated/model'

export type UsedValue = { value: string; count: number }

const mostSuggestions = 5

const key = (value: string) => value.toLocaleLowerCase()

const byAlphabet = (a: string, b: string) => a.localeCompare(b)

const byCount = (a: UsedValue, b: UsedValue) => b.count - a.count || byAlphabet(a.value, b.value)

function countValues(values: string[]): UsedValue[] {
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

export function usedValues({ upcoming, past }: Pick<GatheringList, 'upcoming' | 'past'>): { titles: UsedValue[]; places: UsedValue[] } {
  const gatherings = [...upcoming, ...past].map(({ gathering }) => gathering)
  return {
    titles: countValues(gatherings.map(({ title }) => title)),
    places: countValues(gatherings.flatMap(({ places }) => places).filter((place) => !place.includes(','))),
  }
}

export function suggestionsFor(typed: string, used: UsedValue[], chosen: string[]): string[] {
  const wanted = key(typed.trim())
  if (!wanted) return []
  const left = new Set(chosen.map(key))
  return used
    .filter(({ value }) => !left.has(key(value)))
    .map(({ value }) => ({ value, score: defaultFilter(key(value), wanted) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, mostSuggestions)
    .map(({ value }) => value)
}
