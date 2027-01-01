import { describe, expect, it } from 'vitest'
import type { Gathering, ListedGathering, ListedProject } from '@/api/generated/model'
import { withSaved } from './changeListedGathering'

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

function gathering(id: number, day: string, projectIds: number[], ended = false): Gathering {
  return {
    id,
    title: `Gathering ${id}`,
    places: [],
    placesProbable: false,
    daysProbable: false,
    description: null,
    start: { date: day },
    end: { date: day },
    cancelled: false,
    deadlinePassed: false,
    begun: ended,
    ended,
    projectIds,
    projects: projectIds.map((projectId) => ({ id: projectId, name: `Project ${projectId}` })),
  }
}

function listed(...values: Parameters<typeof gathering>): ListedGathering {
  return { gathering: gathering(...values), counts }
}

function project(id: number, day: string | null, past = false): ListedProject {
  return { id, name: `Project ${id}`, firstDay: day, lastDay: day, gatheringCount: day ? 1 : 0, past, activeLineUpCount: 0 }
}

describe('list with a saved gathering', () => {
  it('leaves out a new gathering together with its unknown project, so that no project stands without its gathering', () => {
    const list = { upcoming: [listed(1, '2027-03-01', [1])], past: [], projects: [project(1, '2027-03-01')] }
    expect(withSaved(list, gathering(2, '2027-04-01', [2]))).toEqual(list)
  })

  it('gives its days to the project it joins and takes them from the project it leaves', () => {
    const list = { upcoming: [listed(1, '2027-03-01', [1])], past: [], projects: [project(2, null), project(1, '2027-03-01')] }
    expect(withSaved(list, gathering(1, '2027-03-08', [2])).projects).toEqual([project(1, null), project(2, '2027-03-08')])
  })

  it('makes a past project current when an upcoming gathering joins it', () => {
    const list = { upcoming: [listed(1, '2027-03-01', [])], past: [listed(2, '2026-03-01', [2], true)], projects: [project(2, '2026-03-01', true)] }
    expect(withSaved(list, gathering(1, '2027-03-01', [2])).projects).toEqual([{ ...project(2, '2026-03-01'), lastDay: '2027-03-01', gatheringCount: 2 }])
  })

  it('puts an unknown past project among the past ones by its last day, so that each year stands once', () => {
    const past = [listed(1, '2026-05-01', [], true), listed(2, '2026-08-01', [2], true), listed(3, '2024-08-01', [3], true)]
    const [latest, oldest] = [project(2, '2026-08-01', true), project(3, '2024-08-01', true)]
    const list = { upcoming: [], past, projects: [latest, oldest] }
    expect(withSaved(list, gathering(1, '2026-05-01', [4], true)).projects).toEqual([latest, project(4, '2026-05-01', true), oldest])
  })
})
