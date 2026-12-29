import type { InvitationStatus, OverviewRow } from '@/api/generated/model'
import type { SectionFilter } from '@/participation/overviewStore'
import { inSection, statuses } from './rows'

export type Staffing = Record<InvitationStatus, number> & { total: number }

/** How many invited members of a section have each status, counted like the chips of the filter group of sections. */
export function staffingOf(rows: OverviewRow[], section: SectionFilter): Staffing {
  const members = rows.filter((row) => inSection(row, section))
  const count = (status: InvitationStatus) => members.filter((row) => row.status === status).length
  return { total: members.length, accepted: count('accepted'), tentative: count('tentative'), declined: count('declined'), pending: count('pending') }
}

/** The statuses the sentence of a row names: accepted always, the others only when a member has them. A section without members names none. */
export function sentenceParts(staffing: Staffing): InvitationStatus[] {
  if (staffing.total === 0) return []
  return statuses.filter((status) => status === 'accepted' || staffing[status] > 0)
}
