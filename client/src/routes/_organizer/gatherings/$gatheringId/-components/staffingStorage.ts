import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'

type StaffingState = { open: boolean | null }

function parseStaffing(text: string): StaffingState | undefined {
  return text === 'true' || text === 'false' ? { open: text === 'true' } : undefined
}

export const useStaffing = create<StaffingState>()(
  persist((): StaffingState => ({ open: null }), {
    name: 'adunata.staffing-open',
    storage: browserStorage(() => localStorage, { parse: parseStaffing, format: ({ open }) => String(open) }),
  }),
)

followOtherTabs(useStaffing)

const unfoldedUpTo = 6

export function opensUnfolded(chosen: boolean | null, sections: number): boolean {
  return chosen ?? sections <= unfoldedUpTo
}

export function foldStaffing(open: boolean): void {
  useStaffing.setState({ open })
}
