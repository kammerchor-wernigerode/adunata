import type { Member } from '@/api/generated/model'

/** The number of members, active or not, whose section has the given id, or who have no section for `null`. */
export function countMembers(members: Member[], sectionId: number | null): number {
  return members.filter((member) => (member.sectionId ?? null) === sectionId).length
}
