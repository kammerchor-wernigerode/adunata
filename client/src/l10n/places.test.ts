import { describe, expect, it } from 'vitest'
import germanTexts from '../../../server/locales/de.ftl?raw'
import englishTexts from '../../../server/locales/en.ftl?raw'
import { createBundle, formatMessage } from './bundle'
import { joinPlaces, placesWithMonth } from './places'
import type { Translate } from './translate'

const bundles = { de: createBundle('de', germanTexts), en: createBundle('en', englishTexts) }
const translator = (locale: 'de' | 'en'): Translate => (id, args) => formatMessage([bundles[locale]], id, args)

describe('joined places', () => {
  it.each([
    [['Köln'], 'Köln', 'Köln'],
    [['Köln', 'Düsseldorf'], 'Köln und Düsseldorf', 'Köln and Düsseldorf'],
    [['Köln', 'Düsseldorf', 'Halle'], 'Köln, Düsseldorf und Halle', 'Köln, Düsseldorf, and Halle'],
    [['Köln', 'Düsseldorf', 'Halle', 'Bonn'], 'Köln, Düsseldorf, Halle und Bonn', 'Köln, Düsseldorf, Halle, and Bonn'],
  ])('joins %j like the server', (places, german, english) => {
    expect(joinPlaces(places, 'de')).toBe(german)
    expect(joinPlaces(places, 'en')).toBe(english)
  })
})

describe('places with the month', () => {
  it.each([
    [[], 'März 2027', 'March 2027'],
    [['Harz'], 'März 2027, voraussichtlich Harz', 'March 2027, probably Harz'],
    [['Hannover', 'Celle'], 'März 2027, voraussichtlich Hannover und Celle', 'March 2027, probably Hannover and Celle'],
  ])('put the month first when %j are not fixed yet', (places, german, english) => {
    const marked = { places, placesProbable: true }
    expect(placesWithMonth(marked, '2027-03-12', 'de', translator('de'))).toBe(german)
    expect(placesWithMonth(marked, '2027-03-12', 'en', translator('en'))).toBe(english)
  })

  it.each([
    [[], 'Ort folgt, März 2027', 'Place to follow, March 2027'],
    [['Harz'], 'Harz, März 2027', 'Harz, March 2027'],
    [['Hannover', 'Celle'], 'Hannover und Celle, März 2027', 'Hannover and Celle, March 2027'],
  ])('put fixed places %j first', (places, german, english) => {
    const fixed = { places, placesProbable: false }
    expect(placesWithMonth(fixed, '2027-03-12', 'de', translator('de'), 'Ort folgt')).toBe(german)
    expect(placesWithMonth(fixed, '2027-03-12', 'en', translator('en'), 'Place to follow')).toBe(english)
  })
})
