import { subMonths } from 'date-fns'
import type { Gathering, GatheringList, Member, Section } from '@/api/generated/model'
import { invitationCount } from '@/participation/invitationCount'
import { formatTimes } from '@/l10n/dates'
import { withProbable } from '@/l10n/probable'
import type { Translate } from '@/l10n/translate'
import { dayOf, hasTimes } from '@/lib/dayOrTime'

export function shortSpan(gathering: Gathering, instanceTimeZone: string | undefined, locale: string, translate: Translate): string {
  const span = hasTimes(gathering) ? formatTimes(gathering, 'short', instanceTimeZone, translate) : formatDays(gathering, locale)
  return withProbable(span, gathering.daysProbable, 'within', translate)
}

function formatDays(gathering: Gathering, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).formatRange(
    new Date(`${dayOf(gathering.start)}T00:00`),
    new Date(`${dayOf(gathering.end)}T00:00`),
  )
}

export type GatheringOption = { gathering: Gathering; count: number }

/** The gatherings whose invitees can be applied: upcoming ones by first day, then those of the last twelve months newest first, each with at least one invitation and never the own one, if any. */
export function gatheringOptions(list: GatheringList, own?: number, today = new Date()): GatheringOption[] {
  const yearAgo = subMonths(today, 12)
  const recent = list.past.filter((listed) => new Date(`${dayOf(listed.gathering.end)}T00:00`) >= yearAgo)
  return [...list.upcoming, ...recent]
    .map((listed) => ({ gathering: listed.gathering, count: invitationCount(listed.counts) }))
    .filter((option) => option.count > 0 && option.gathering.id !== own)
}

export function activeMembers(members: Member[]): Member[] {
  return members
    .filter((member) => member.active)
    .toSorted((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
}

export type Applied = { ticked: string[]; count: number; already: number }

/** Adds the eligible members among `memberIds` to the ticks. It never removes a tick. */
export function applyPreselection(ticked: string[], memberIds: number[], eligible: Set<string>): Applied {
  const chosen = [...new Set(memberIds.map(String))].filter((id) => eligible.has(id))
  const already = chosen.filter((id) => ticked.includes(id)).length
  return { ticked: [...ticked, ...chosen.filter((id) => !ticked.includes(id))], count: chosen.length, already }
}

function name(member: Member): string {
  return `${member.firstName} ${member.lastName}`
}

export type NamedGroup = { section?: string; names: string[] }

/** The names of the chosen members per section in the order of the sections, those without a section last under `noSection`. Without any section in the ensemble one group holds every name. */
export function namesPerSection(chosen: Member[], sections: Section[], noSection: string): NamedGroup[] {
  if (sections.length === 0) return [{ names: chosen.map(name) }]
  const groups: NamedGroup[] = sections.map((section) => ({
    section: section.name,
    names: chosen.filter((member) => member.sectionId === section.id).map(name),
  }))
  const known = new Set(sections.map((section) => section.id))
  groups.push({ section: noSection, names: chosen.filter((member) => !known.has(member.sectionId ?? -1)).map(name) })
  return groups.filter((group) => group.names.length > 0)
}
