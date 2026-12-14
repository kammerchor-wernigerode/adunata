import type { Member, Section } from '@/api/generated/model'

/** The id of a section as text, or none for members without a section. */
export type SectionFilter = `${number}` | 'none'

/** Whether a member belongs to the section a filter names. */
export function inSection(member: Member, section: SectionFilter): boolean {
  return section === 'none' ? (member.sectionId ?? null) === null : String(member.sectionId) === section
}

/** The number of members, active or not, who belong to the section a filter names. */
export function countMembers(members: Member[], section: SectionFilter): number {
  return members.filter((member) => inSection(member, section)).length
}

/** The chips that the comma-separated value of the address chooses, without values that name no chip on the page. */
export function chosenSections(value: string | undefined, sections: Section[], members: Member[]): SectionFilter[] {
  const available = new Set<string>(sections.map((section) => String(section.id)))
  if (sections.length > 0 && members.some((member) => inSection(member, 'none'))) available.add('none')
  return [...new Set(value?.split(','))].filter((chip): chip is SectionFilter => available.has(chip))
}
