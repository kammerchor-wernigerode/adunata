import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage } from '@/lib/browserStorage'

type SentInvitations = { flows: string[] }

function parseFlows(text: string): SentInvitations | undefined {
  const flows: unknown = JSON.parse(text)
  return Array.isArray(flows) ? { flows: flows.filter((flow): flow is string => typeof flow === 'string') } : undefined
}

export const useSentInvitations = create<SentInvitations>()(
  persist((): SentInvitations => ({ flows: [] }), {
    name: 'adunata.sent-invitations',
    storage: browserStorage(() => sessionStorage, { parse: parseFlows, format: ({ flows }) => JSON.stringify(flows) }),
  }),
)

export function recordSent(flow: string): void {
  useSentInvitations.setState(({ flows }) => ({ flows: [...flows, flow] }))
}
