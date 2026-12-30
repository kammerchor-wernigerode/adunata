import type { GatheringList, ListedGathering, ListedProject } from '@/api/generated/model'
import { dayOf } from '@/lib/dayOrTime'

function spanning(project: ListedProject, listed: ListedGathering[]): ListedProject {
  const own = listed.map(({ gathering }) => gathering).filter(({ projectIds }) => projectIds.includes(project.id))
  return {
    ...project,
    firstDay: own.map(({ start }) => dayOf(start)).toSorted()[0] ?? null,
    lastDay: own.map(({ end }) => dayOf(end)).toSorted().at(-1) ?? null,
    gatheringCount: own.length,
    past: own.length > 0 && own.every(({ ended }) => ended),
  }
}

function byLatestLastDay(a: ListedProject, b: ListedProject) {
  return (b.lastDay ?? '').localeCompare(a.lastDay ?? '') || a.id - b.id
}

export function withoutGathering(list: GatheringList, id: number): GatheringList {
  const remains = ({ gathering }: ListedGathering) => gathering.id !== id
  const [upcoming, past] = [list.upcoming.filter(remains), list.past.filter(remains)]
  const removed = [...list.upcoming, ...list.past].find((listed) => !remains(listed))
  const projects = list.projects.map((project) => (removed?.gathering.projectIds.includes(project.id) ? spanning(project, [...upcoming, ...past]) : project))
  return {
    upcoming,
    past,
    projects: [
      ...projects.filter((project) => project.gatheringCount === 0).toSorted((a, b) => b.id - a.id),
      ...projects.filter((project) => project.gatheringCount > 0 && !project.past),
      ...projects.filter((project) => project.past).toSorted(byLatestLastDay),
    ],
  }
}
