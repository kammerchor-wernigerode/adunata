import { formatDay } from './dates'
import { withProbable } from './probable'
import type { Translate } from './translate'

type Places = { places: readonly string[]; placesProbable: boolean }

/** Joins the places of a gathering as a list in the reader's language, such as "Köln, Düsseldorf und Halle". */
export function joinPlaces(places: readonly string[], locale: string): string {
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(places)
}

export function placesWithMonth({ places, placesProbable }: Places, firstDay: string, locale: string, translate: Translate, placeToFollow = ''): string {
  const month = formatDay(firstDay, locale, { month: 'long', year: 'numeric' })
  const named = joinPlaces(places, locale) || placeToFollow
  if (!named) return month
  return placesProbable ? `${month}, ${withProbable(named, true, 'within', translate)}` : `${named}, ${month}`
}
