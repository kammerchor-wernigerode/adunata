import { create } from 'zustand'

export type StatusFilter = 'all' | 'active' | 'inactive'

type MemberListState = {
  search: string
  filter: StatusFilter
  page: number
  sections: string | undefined
  sectionsOfPage: string | undefined
}

export const useMemberList = create<MemberListState>()(() => ({ search: '', filter: 'all', page: 1, sections: undefined, sectionsOfPage: undefined }))

export function changeMemberList(change: Partial<MemberListState>): void {
  useMemberList.setState(change)
}

export function resetMemberList(): void {
  useMemberList.setState(useMemberList.getInitialState(), true)
}

export function sectionsSearch(sections: string | undefined): { sections?: string } {
  return sections ? { sections } : {}
}

export function memberListSearch(): { sections?: string } {
  return sectionsSearch(useMemberList.getState().sections)
}
