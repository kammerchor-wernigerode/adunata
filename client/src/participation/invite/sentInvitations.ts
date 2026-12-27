const storageKey = 'adunata.sent-invitations'

let sentFlows = new Set(storedSentFlows())
const listeners = new Set<() => void>()

function storedSentFlows(): string[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(value) ? value.filter((flow): flow is string => typeof flow === 'string') : []
  } catch {
    return []
  }
}

function storeSentFlows() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify([...sentFlows]))
  } catch {
    return
  }
}

export function recordSent(flow: string) {
  sentFlows.add(flow)
  storeSentFlows()
  for (const listener of listeners) listener()
}

export function wasSent(flow: string) {
  return sentFlows.has(flow)
}

export function subscribeSent(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function forgetSentInMemory() {
  sentFlows = new Set(storedSentFlows())
}
