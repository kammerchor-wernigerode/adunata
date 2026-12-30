import { describe, expect, it } from 'vitest'
import type { Gathering, Member } from '@/api/generated/model'
import { plain } from '@/testing/plain'
import { applyPreselection, gatheringOptions, namesPerSection, shortSpan } from './choice'

const gathering: Gathering = { id: 1, title: 'A', places: [], placesProbable: false, daysProbable: false, description: null, start: { date: '2027-03-01' }, end: { date: '2027-03-01' }, cancelled: false, deadlinePassed: false, begun: false, ended: false, projectIds: [], projects: [] }
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 2, notified: 2 }
const none = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const member: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'a@example.org', language: 'en', active: true }

describe('choice of members', () => {
  it('offers upcoming gatherings with invitations, then those of the last twelve months, without the own one', () => {
    const options = gatheringOptions(
      {
        upcoming: [
          { gathering: { ...gathering, id: 2 }, counts },
          { gathering: { ...gathering, id: 3 }, counts: none },
          { gathering: { ...gathering, id: 9 }, counts },
        ],
        past: [
          { gathering: { ...gathering, id: 4, end: { date: '2026-10-01' }, ended: true, cancelled: true }, counts },
          { gathering: { ...gathering, id: 5, end: { date: '2025-10-01' }, ended: true }, counts },
        ],
        projects: [],
      },
      9,
      new Date('2026-12-10T00:00'),
    )
    expect(options.map((option) => [option.gathering.id, option.count])).toEqual([
      [2, 2],
      [4, 2],
    ])
  })

  it('adds the eligible members of a preselection and keeps every tick', () => {
    expect(applyPreselection(['1'], [1, 2, 3], new Set(['1', '2']))).toEqual({ ticked: ['1', '2'], count: 2, already: 1 })
    expect(applyPreselection(['7'], [2, 3], new Set(['2']))).toEqual({ ticked: ['7', '2'], count: 1, already: 0 })
  })

  it('groups names by section in their order with those without a section last', () => {
    const sections = [
      { id: 1, name: 'Soprano' },
      { id: 2, name: 'Alto' },
    ]
    const chosen = [
      { ...member, firstName: 'Miriam', lastName: 'Çelik', sectionId: 2 },
      { ...member, firstName: 'Hannah', lastName: 'Grünewald', sectionId: 2 },
      { ...member, firstName: 'Ada', sectionId: null },
      { ...member, firstName: 'Sara', sectionId: 1 },
    ]
    expect(namesPerSection(chosen, sections, 'No section')).toEqual([
      { section: 'Soprano', names: ['Sara Lovelace'] },
      { section: 'Alto', names: ['Miriam Çelik', 'Hannah Grünewald'] },
      { section: 'No section', names: ['Ada Lovelace'] },
    ])
    expect(namesPerSection([{ ...member, sectionId: null }], [], 'No section')).toEqual([{ names: ['Ada Lovelace'] }])
  })
})

const translate = (id: string, args?: Record<string, unknown>) => `${id}(${String(args?.value)})`

describe('days of a gathering within a sentence', () => {
  it('have the mark for the small letter only when they are not fixed yet', () => {
    expect(plain(shortSpan({ ...gathering, daysProbable: true }, undefined, 'en', translate))).toBe('probable-within(March 1, 2027)')
    expect(plain(shortSpan(gathering, undefined, 'en', translate))).toBe('March 1, 2027')
  })
})
