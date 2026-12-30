import { create } from 'zustand'

type SessionEnd = { cause: 'expired' | 'signedOut' | undefined; changeLost: boolean }

export const useSessionEnd = create<SessionEnd>()(() => ({ cause: undefined, changeLost: false }))

export function noteSessionEnd(cause: SessionEnd['cause']) {
  useSessionEnd.setState({ cause, changeLost: false })
}

export function noteLostChange() {
  useSessionEnd.setState({ changeLost: true })
}
