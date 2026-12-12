import type { GatheringList, ListedGathering, Project } from '@/api/generated/model'

/** A gathering in the group of a project, with the names of its other projects. */
export type GroupRow = ListedGathering & { otherProjects: string[] }

/** A project with all its gatherings by first day. */
export type ProjectGroup = { project: Project; gatherings: GroupRow[] }

/** The gathering list by project. */
export type ProjectSections = {
  current: ProjectGroup[]
  upcomingWithoutProject: ListedGathering[]
  pastWithoutProject: ListedGathering[]
  pastProjects: { year: string; groups: ProjectGroup[] }[]
}

/** Groups items by a year, keeping the order of the items. */
export function groupByYear<T>(items: T[], yearOf: (item: T) => string): { year: string; items: T[] }[] {
  const years: { year: string; items: T[] }[] = []
  for (const item of items) {
    const year = yearOf(item)
    const last = years.at(-1)
    if (last?.year === year) last.items.push(item)
    else years.push({ year, items: [item] })
  }
  return years
}

function byFirstDay(a: ListedGathering, b: ListedGathering) {
  return a.gathering.firstDay.localeCompare(b.gathering.firstDay) || a.gathering.id - b.gathering.id
}

function withoutProject(listed: ListedGathering) {
  return listed.gathering.projectIds.length === 0
}

/** Splits the gathering list into the sections by project, keeping the order of the projects of the response. Names the other projects of a row by name in the language of the reader, ignoring case. */
export function projectSections({ upcoming, past, projects }: GatheringList, locale: string): ProjectSections {
  const byName = new Intl.Collator(locale, { sensitivity: 'accent' }).compare
  const names = new Map(projects.map((project) => [project.id, project.name]))
  const all = [...upcoming, ...past]

  function group(project: Project): ProjectGroup {
    const gatherings = all
      .filter((listed) => listed.gathering.projectIds.includes(project.id))
      .toSorted(byFirstDay)
      .map(({ gathering, counts }) => ({
        gathering,
        counts,
        otherProjects: gathering.projectIds
          .filter((id) => id !== project.id)
          .flatMap((id) => names.get(id) ?? [])
          .toSorted(byName),
      }))
    return { project, gatherings }
  }

  const pastProjects = projects.filter((project) => project.past)
  return {
    current: projects.filter((project) => !project.past).map(group),
    upcomingWithoutProject: upcoming.filter(withoutProject),
    pastWithoutProject: past.filter(withoutProject),
    pastProjects: groupByYear(pastProjects, (project) => project.lastDay?.slice(0, 4) ?? '').map(({ year, items }) => ({ year, groups: items.map(group) })),
  }
}
