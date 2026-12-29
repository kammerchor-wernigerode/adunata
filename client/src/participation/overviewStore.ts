import { create } from 'zustand'
import type { InvitationStatus } from '@/api/generated/model'

export type StatusFilter = 'all' | InvitationStatus
export type BedFilter = 'need' | 'offer'
export type CarFilter = 'car' | 'no-car' | 'ride'
export type SectionFilter = `${number}` | 'none'
export type Sort = 'name' | 'arrival'
export type Grouping = 'status' | 'section' | 'none'

export type Criteria = { term: string; status: StatusFilter; beds: BedFilter[]; cars: CarFilter[]; sections: SectionFilter[] }

type OverviewView = { criteria: Criteria; expanded: boolean; sort: Sort; grouping: Grouping }

type OverviewState = OverviewView & { gatheringId: number | undefined }

export const noFilter: Criteria = { term: '', status: 'all', beds: [], cars: [], sections: [] }

const useKeptOverview = create<OverviewState>()(() => ({ gatheringId: undefined, criteria: noFilter, expanded: false, sort: 'name', grouping: 'section' }))

function viewOf(state: OverviewState, gatheringId: number): OverviewView {
  return state.gatheringId === gatheringId ? state : useKeptOverview.getInitialState()
}

export function useOverviewView(gatheringId: number): OverviewView {
  return useKeptOverview((state) => viewOf(state, gatheringId))
}

export function changeOverviewView(gatheringId: number, change: Partial<OverviewView>): void {
  useKeptOverview.setState((state) => ({ ...viewOf(state, gatheringId), ...change, gatheringId }))
}

export function resetOverviewView(): void {
  useKeptOverview.setState(useKeptOverview.getInitialState(), true)
}

export function resetOverviewViewOutside(gatheringId: number | undefined): void {
  if (useKeptOverview.getState().gatheringId !== gatheringId) resetOverviewView()
}
