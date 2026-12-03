import { describe, expect, it } from 'vitest'
import { commit, endsPlace, open, remove } from './placeEntries'

describe('entries of the places', () => {
  it('adds each part of pasted text once and in order', () => {
    const { entries, added, doubled } = commit({ places: [], typed: 'Köln, Düsseldorf,, Halle (Saale), köln', openedAt: null })
    expect(entries).toEqual({ places: ['Köln', 'Düsseldorf', 'Halle (Saale)'], typed: '', openedAt: null })
    expect(added).toEqual(['Köln', 'Düsseldorf', 'Halle (Saale)'])
    expect(doubled).toEqual([])
  })

  it('keeps a place the list holds typed', () => {
    const { entries, doubled } = commit({ places: ['Köln'], typed: 'köln', openedAt: null })
    expect(entries.places).toEqual(['Köln'])
    expect(entries.typed).toBe('köln')
    expect(doubled).toEqual(['köln'])
  })

  it('returns an opened place to its position', () => {
    const opened = open({ places: ['Köln', 'Düsseldorf'], typed: '', openedAt: null }, 0)!
    expect(opened.entries).toEqual({ places: ['Düsseldorf'], typed: 'Köln', openedAt: 0 })
    expect(commit({ ...opened.entries, typed: 'Bonn' }).entries.places).toEqual(['Bonn', 'Düsseldorf'])
  })

  it('opens nothing while typed text stays', () => {
    expect(open({ places: ['Köln'], typed: 'köln', openedAt: null }, 0)).toBeNull()
  })

  it('moves the opened position when an earlier entry goes', () => {
    const { entries, index } = remove({ places: ['Köln', 'Bonn'], typed: 'Halle', openedAt: 2 }, 'Köln')
    expect(index).toBe(0)
    expect(entries).toEqual({ places: ['Bonn'], typed: 'Halle', openedAt: 1 })
  })

  it('waits while every part with a comma is already listed', () => {
    expect(endsPlace({ places: [], typed: 'Köln,', openedAt: null })).toBe(true)
    expect(endsPlace({ places: ['Köln'], typed: 'Halle', openedAt: null })).toBe(false)
  })
})
