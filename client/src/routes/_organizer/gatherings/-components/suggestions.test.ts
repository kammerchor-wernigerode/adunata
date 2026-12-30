import { describe, expect, it } from 'vitest'
import type { ListedGathering } from '@/api/generated/model'
import { suggestionsFor, usedValues } from './suggestions'

function listed(title: string, places: string[] = [], id = 1) {
  return { gathering: { id, title, places } } as ListedGathering
}

function titlesFor(typed: string, titles: string[]) {
  return suggestionsFor(typed, usedValues({ upcoming: [], past: titles.map((title) => listed(title)) }, 'en').titles, [])
}

function placesFor(typed: string, places: string[], chosen: string[] = []) {
  return suggestionsFor(typed, usedValues({ upcoming: places.map((place) => listed('Probe', [place])), past: [] }, 'en').places, chosen)
}

describe('suggestions for a typed text', () => {
  it('puts the start of the value before the start of a later word and that before the inside of a word, whatever the frequency', () => {
    expect(titlesFor('probe', ['Hauptprobe', 'Hauptprobe', 'Hauptprobe', 'Lange Probe', 'Lange Probe', 'Probentag'])).toEqual(['Probentag', 'Lange Probe', 'Hauptprobe'])
  })

  it('puts the more frequent value first between equal matches and the alphabet after it', () => {
    expect(titlesFor('p', ['Probe C', 'Probe B', 'Probe A', 'Probe C'])).toEqual(['Probe C', 'Probe A', 'Probe B'])
  })

  it.each([
    ['de', ['Probe Öl', 'Probe Zelt']],
    ['sv', ['Probe Zelt', 'Probe Öl']],
  ])('follows the alphabet of the given language %s and not that of the browser', (locale, ordered) => {
    const { titles } = usedValues({ upcoming: [listed('Probe Zelt'), listed('Probe Öl')], past: [] }, locale)
    expect(suggestionsFor('probe', titles, [])).toEqual(ordered)
  })

  it('leaves out the edited gathering, also from the count of the spellings', () => {
    const past = [listed('Prob', ['köln'], 1), listed('Probe', ['köln'], 2), listed('Probe', ['Köln'], 3)]
    const { titles, places } = usedValues({ upcoming: [], past }, 'en', 1)
    expect(suggestionsFor('pro', titles, [])).toEqual(['Probe'])
    expect(suggestionsFor('k', places, [])).toEqual(['Köln'])
  })

  it.each([
    ['probe', 'Probentag', 'Probe'],
    ['probe', 'Neue Probe heute', 'Lange Probe'],
    ['aula', 'Halle (Aula)', 'Alte Aula'],
    ['prbe', 'Vorprobe', 'Probe'],
  ])('lets the frequency decide for %j between %j and the equally close %j', (typed, frequent, rare) => {
    expect(titlesFor(typed, [rare, frequent, frequent])).toEqual([frequent, rare])
  })

  it.each([
    ['a doubled letter', 'saal', 'Salzburg'],
    ['swapped letters', 'lö', 'Köln'],
    ['a hyphen for a space', '-', 'Neue Aula'],
  ])('leaves out a value that does not hold the typed characters in their order: %s', (_, typed, place) => {
    expect(placesFor(typed, [place])).toEqual([])
  })

  it('counts upcoming and past gatherings together', () => {
    const { titles } = usedValues({ upcoming: [listed('Probe B')], past: [listed('Probe A'), listed('Probe B')] }, 'en')
    expect(suggestionsFor('probe', titles, [])).toEqual(['Probe B', 'Probe A'])
  })

  it('finds a value when a letter is left out', () => {
    expect(placesFor('Wernigrode', ['Wernigerode', 'Köln'])).toEqual(['Wernigerode'])
  })

  it('ignores the case of the typed text and spaces around it', () => {
    expect(placesFor(' KÖLN ', ['Köln'])).toEqual(['Köln'])
  })

  it.each(['', '  '])('suggests nothing for %j', (typed) => {
    expect(placesFor(typed, ['Köln'])).toEqual([])
  })

  it('joins spellings that differ only in case under the most frequent one and counts them together', () => {
    expect(placesFor('k', ['KÖLN', 'Köln', 'Köln', 'Kassel', 'Kassel'])).toEqual(['Köln', 'Kassel'])
  })

  it('prefers the spelling with the upper case when two are equally frequent', () => {
    expect(placesFor('k', ['köln', 'Köln'])).toEqual(['Köln'])
  })

  it('shows at most five', () => {
    expect(titlesFor('p', ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'])).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
  })

  it('leaves out a chosen place in another case', () => {
    expect(placesFor('k', ['Köln', 'Kassel'], ['köln'])).toEqual(['Kassel'])
  })

  it('leaves out a stored place with a comma', () => {
    expect(placesFor('m', ['Music academy, Springfield', 'Magdeburg'])).toEqual(['Magdeburg'])
  })
})
