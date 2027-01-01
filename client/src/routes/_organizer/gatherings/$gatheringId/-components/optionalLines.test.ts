import { describe, expect, it } from 'vitest'
import type { Gathering } from '@/api/generated/model'
import { optionalLines, offersEdit } from './optionalLines'

const plain: Gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: [],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2027-03-12' },
  end: { date: '2027-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}

describe('lines in the head of a gathering', () => {
  it('are none for a gathering that has only days', () => {
    expect(optionalLines(plain)).toEqual([])
  })

  it('stand in the order of the page when the gathering has all of them', () => {
    const everything = { ...plain, daysProbable: true, projects: [{ id: 7, name: 'Passion' }], cancelled: true, ended: true, lastDayToAnswer: '2027-03-01', description: 'Bring your sheets.' }
    expect(optionalLines(everything)).toEqual(['times', 'projects', 'cancelled', 'ended', 'deadline', 'description'])
  })

  it.each([
    ['cancelled', { ...plain, cancelled: true }],
    ['ended', { ...plain, ended: true }],
  ])('state that the gathering is %s, which then offers no edit', (line, gathering) => {
    expect(optionalLines(gathering)).toEqual([line])
    expect(offersEdit(gathering)).toBe(false)
  })
})
