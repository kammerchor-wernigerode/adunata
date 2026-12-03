import { describe, expect, it } from 'vitest'
import { joinPlaces } from './places'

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
