import { describe, expect, it } from 'vitest'
import type { Gathering, ListedGathering, ListedProject } from '@/api/generated/model'
import { withoutGathering } from './withoutGathering'

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }

function listed(id: number, firstDay: string, lastDay: string, projectIds: number[], ended = false): ListedGathering {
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
    begun: ended,
    ended,
    projectIds,
    projects: [],
  }
  return { gathering, counts }
}

function project(id: number, firstDay: string | null, lastDay: string | null, gatheringCount: number, past = false): ListedProject {
  return { id, name: `Project ${id}`, description: null, firstDay, lastDay, gatheringCount, past, activeLineUpCount: 0 }
}

describe('list without a deleted gathering', () => {
  it('shortens the span of its project to the gatherings that remain and leaves other projects alone', () => {
    const [first, long, last] = [listed(1, '2027-03-01', '2027-03-02', [1]), listed(2, '2027-03-05', '2027-03-20', [1]), listed(3, '2027-03-10', '2027-04-11', [1])]
    const other = project(2, '2027-01-01', '2027-12-31', 9)
    const list = { upcoming: [first, long, last], past: [], projects: [project(1, '2027-03-01', '2027-04-11', 3), other] }
    expect(withoutGathering(list, 3)).toEqual({ upcoming: [first, long], past: [], projects: [project(1, '2027-03-01', '2027-03-20', 2), other] })
    expect(withoutGathering(list, 1).projects[0]).toEqual(project(1, '2027-03-05', '2027-04-11', 2))
  })

  it('keeps a project without a remaining gathering as a current one without days', () => {
    const list = { upcoming: [], past: [listed(1, '2026-03-01', '2026-03-02', [1], true)], projects: [project(1, '2026-03-01', '2026-03-02', 1, true)] }
    expect(withoutGathering(list, 1).projects).toEqual([project(1, null, null, 0)])
  })

  it('moves a project whose last upcoming gathering is gone among the past ones, latest last day first', () => {
    const past = [listed(3, '2026-08-01', '2026-08-02', [3], true), listed(2, '2026-05-01', '2026-05-02', [1], true), listed(4, '2025-01-01', '2025-01-02', [4], true)]
    const projects = [project(1, '2026-05-01', '2027-03-01', 2), project(3, '2026-08-01', '2026-08-02', 1, true), project(4, '2025-01-01', '2025-01-02', 1, true)]
    const { projects: remaining } = withoutGathering({ upcoming: [listed(1, '2027-03-01', '2027-03-01', [1])], past, projects }, 1)
    expect(remaining).toEqual([projects[1], project(1, '2026-05-01', '2026-05-02', 1, true), projects[2]])
  })

  it('puts a past project that lost its only gathering before the current ones with a gathering', () => {
    const upcoming = [listed(1, '2027-03-01', '2027-03-02', [1])]
    const past = [listed(2, '2026-03-01', '2026-03-02', [2], true)]
    const [current, emptied] = [project(1, '2027-03-01', '2027-03-02', 1), project(2, '2026-03-01', '2026-03-02', 1, true)]
    expect(withoutGathering({ upcoming, past, projects: [current, emptied] }, 2).projects).toEqual([project(2, null, null, 0), current])
  })

  it('puts each current project that lost its only gathering before those with a gathering, newest first together with one that had none', () => {
    const upcoming = [listed(1, '2027-03-01', '2027-03-02', [2]), listed(2, '2027-04-01', '2027-04-02', [3, 4])]
    const [empty, current] = [project(1, null, null, 0), project(2, '2027-03-01', '2027-03-02', 1)]
    const projects = [empty, current, project(3, '2027-04-01', '2027-04-02', 1), project(4, '2027-04-01', '2027-04-02', 1)]
    expect(withoutGathering({ upcoming, past: [], projects }, 2).projects).toEqual([project(4, null, null, 0), project(3, null, null, 0), empty, current])
  })

  it('leaves a current project that keeps an upcoming gathering in its place', () => {
    const upcoming = [listed(1, '2027-03-01', '2027-03-02', [1]), listed(2, '2027-04-01', '2027-04-02', [2]), listed(3, '2027-05-01', '2027-05-02', [2]), listed(4, '2027-06-01', '2027-06-02', [3])]
    const [first, last] = [project(1, '2027-03-01', '2027-03-02', 1), project(3, '2027-06-01', '2027-06-02', 1)]
    const projects = [first, project(2, '2027-04-01', '2027-05-02', 2), last]
    expect(withoutGathering({ upcoming, past: [], projects }, 3).projects).toEqual([first, project(2, '2027-04-01', '2027-04-02', 1), last])
  })
})
