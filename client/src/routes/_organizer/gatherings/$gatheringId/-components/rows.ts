import type { InvitationStatus, OverviewRow, Section } from '@/api/generated/model'

export const statuses: InvitationStatus[] = ['accepted', 'tentative', 'declined', 'pending']

export type StatusFilter = 'all' | InvitationStatus
export type BedFilter = 'need' | 'offer'
export type CarFilter = 'car' | 'no-car' | 'ride'
/** The id of a section as text, or none for members without a section. */
export type SectionFilter = `${number}` | 'none'
export type Sort = 'name' | 'arrival'
export type Grouping = 'status' | 'section' | 'none'

export type Criteria = { term: string; status: StatusFilter; beds: BedFilter[]; cars: CarFilter[]; sections: SectionFilter[] }

export const bedTests: Record<BedFilter, (row: OverviewRow) => boolean> = {
  need: (row) => row.beds === 'need',
  offer: (row) => row.beds === 'offer',
}

export const carTests: Record<CarFilter, (row: OverviewRow) => boolean> = {
  car: (row) => row.car === 'drive',
  'no-car': (row) => row.car === 'none',
  ride: (row) => row.car === 'ride',
}

/** Whether a row belongs to the section a filter names. */
export function inSection(row: OverviewRow, section: SectionFilter): boolean {
  return section === 'none' ? (row.sectionId ?? null) === null : String(row.sectionId) === section
}

/** Drops chosen sections that a refetch no longer offers a chip for, such as a section another organizer deleted. */
export function withAvailableSections(criteria: Criteria, rows: OverviewRow[], sections: Section[]): Criteria {
  const available = new Set<SectionFilter>(sections.map((section) => `${section.id}` as const))
  if (rows.some((row) => inSection(row, 'none'))) available.add('none')
  return { ...criteria, sections: criteria.sections.filter((section) => available.has(section)) }
}

function anyOf<Key extends string>(chosen: Key[], tests: Record<Key, (row: OverviewRow) => boolean>, row: OverviewRow): boolean {
  return chosen.length === 0 || chosen.some((key) => tests[key](row))
}

/** Whether a row passes the search and every filter. Chips of one group add rows, groups and the search narrow them. */
export function matches(row: OverviewRow, { term, status, beds, cars, sections }: Criteria): boolean {
  const wanted = term.trim().toLocaleLowerCase()
  const named = [row.firstName, row.lastName].some((name) => name.toLocaleLowerCase().includes(wanted))
  const sectioned = sections.length === 0 || sections.some((section) => inSection(row, section))
  return named && (status === 'all' || row.status === status) && anyOf(beds, bedTests, row) && anyOf(cars, carTests, row) && sectioned
}

function byName(locale: string) {
  return (a: OverviewRow, b: OverviewRow) => a.lastName.localeCompare(b.lastName, locale) || a.firstName.localeCompare(b.firstName, locale)
}

/** The arrival of a member who comes, from the first day on when the response names none. A member who does not come has none. */
function arrivalOf(row: OverviewRow, firstDay: string): string | null {
  if (row.status !== 'accepted' && row.status !== 'tentative') return null
  return row.arrival ?? `${firstDay}T00:00`
}

/** Sorts by last and first name, or by arrival with members without one last and ties by name. */
export function sortRows(rows: OverviewRow[], sort: Sort, firstDay: string, locale: string): OverviewRow[] {
  const names = byName(locale)
  if (sort === 'name') return rows.toSorted(names)
  return rows.toSorted((a, b) => {
    const [first, second] = [arrivalOf(a, firstDay), arrivalOf(b, firstDay)]
    if (first !== second) {
      if (first === null) return 1
      if (second === null) return -1
      return first < second ? -1 : 1
    }
    return names(a, b)
  })
}
