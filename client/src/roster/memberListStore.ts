import { create } from 'zustand'
import type { SectionFilter } from '@/roster/sectionFilter'

export type StatusFilter = 'all' | 'active' | 'inactive'

type MemberListState = { search: string; filter: StatusFilter; page: number; sections: SectionFilter[] }

export const useMemberList = create<MemberListState>()(() => ({ search: '', filter: 'all', page: 1, sections: [] }))

export function changeMemberList(change: Partial<MemberListState>): void {
  useMemberList.setState(change)
}

export function resetMemberList(): void {
  useMemberList.setState(useMemberList.getInitialState(), true)
}

export function sectionsSearch(sections: SectionFilter[]): { sections?: string } {
  return sections.length > 0 ? { sections: sections.join(',') } : {}
}

export function memberListSearch(): { sections?: string } {
  return sectionsSearch(useMemberList.getState().sections)
}
