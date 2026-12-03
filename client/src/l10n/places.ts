/** Joins the places of a gathering as a list in the reader's language, such as "Köln, Düsseldorf und Halle". */
export function joinPlaces(places: readonly string[], locale: string): string {
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(places)
}
