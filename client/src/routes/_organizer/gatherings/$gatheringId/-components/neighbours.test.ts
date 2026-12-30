import { describe, expect, it } from 'vitest'
import type { Gathering, ListedGathering } from '@/api/generated/model'
import { neighboursOf } from './neighbours'

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

function listed(id: number, firstDay: string, lastDay = firstDay, state: Partial<Gathering> = {}): ListedGathering {
  const gathering: Gathering = {
    id,
    title: `Gathering ${id}`,
    places: [],
    placesProbable: false,
    daysProbable: false,
    description: null,
    start: { date: firstDay },
    end: { date: lastDay },
    cancelled: false,
    deadlinePassed: false,
    begun: false,
    ended: false,
    projectIds: [],
    projects: [],
    ...state,
  }
  return { gathering, counts }
}

function idsAround(id: number, upcoming: ListedGathering[], past: ListedGathering[] = []) {
  const { previous, next } = neighboursOf({ upcoming, past, projects: [] }, id)
  return [previous?.id, next?.id]
}

describe('neighbours of a gathering', () => {
  it('cross from the latest past gathering to the first upcoming one and back', () => {
    const upcoming = [listed(3, '2027-07-01'), listed(4, '2027-08-01')]
    const past = [listed(2, '2027-05-01'), listed(1, '2027-04-01')]
    expect(idsAround(2, upcoming, past)).toEqual([1, 3])
    expect(idsAround(3, upcoming, past)).toEqual([2, 4])
  })

  it('put a running gathering before one that started later and has ended', () => {
    const upcoming = [listed(1, '2027-06-01', '2027-06-30')]
    const past = [listed(2, '2027-06-10', '2027-06-11')]
    expect(idsAround(1, upcoming, past)).toEqual([undefined, 2])
    expect(idsAround(2, upcoming, past)).toEqual([1, undefined])
  })

  it('follow the order of creation when the start is the same, also among past gatherings with the latest first', () => {
    const past = [listed(3, '2027-06-01'), listed(2, '2027-06-01'), listed(1, '2027-06-01')]
    expect([1, 2, 3].map((id) => idsAround(id, [], past))).toEqual([[undefined, 2], [1, 3], [2, undefined]])
  })

  it('include a cancelled gathering', () => {
    const upcoming = [listed(1, '2027-06-01'), listed(2, '2027-06-02', '2027-06-02', { cancelled: true }), listed(3, '2027-06-03')]
    expect(idsAround(1, upcoming)).toEqual([undefined, 2])
    expect(idsAround(2, upcoming)).toEqual([1, 3])
  })

  it('cross the border of a project', () => {
    const inProject = { projectIds: [7], projects: [{ id: 7, name: 'Passion' }] }
    const upcoming = [listed(1, '2027-06-01', '2027-06-01', inProject), listed(2, '2027-06-02', '2027-06-02', inProject), listed(3, '2027-06-03'), listed(4, '2027-06-04', '2027-06-04', inProject)]
    expect(idsAround(2, upcoming)).toEqual([1, 3])
    expect(idsAround(4, upcoming)).toEqual([3, undefined])
  })

  it('are missing on both sides of the only gathering', () => {
    expect(idsAround(1, [listed(1, '2027-06-01')])).toEqual([undefined, undefined])
  })

  it('are missing for a gathering that the list does not hold', () => {
    expect(idsAround(9, [listed(1, '2027-06-01'), listed(2, '2027-06-02')])).toEqual([undefined, undefined])
  })
})
