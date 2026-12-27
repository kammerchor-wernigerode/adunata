import type { Choice } from './ChoiceStep'

const storagePrefix = 'adunata.invite-choice.'

const choices = new Map<string, Choice | undefined>()
const listeners = new Set<() => void>()

function isChoice(value: unknown): value is Choice {
  if (typeof value !== 'object' || value === null) return false
  const { ticked, search, view } = value as Record<string, unknown>
  return Array.isArray(ticked) && ticked.every((id) => typeof id === 'string') && typeof search === 'string' && (view === 'all' || view === 'selected')
}

function readChoice(entry: string): Choice | undefined {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storagePrefix + entry) ?? 'null')
    return isChoice(value) ? value : undefined
  } catch {
    return undefined
  }
}

function writeChoice(entry: string, choice: Choice): boolean {
  try {
    sessionStorage.removeItem(storagePrefix + entry)
    sessionStorage.setItem(storagePrefix + entry, JSON.stringify(choice))
    return true
  } catch {
    return false
  }
}

export function storedChoice(entry: string): Choice | undefined {
  if (!choices.has(entry)) choices.set(entry, readChoice(entry))
  return choices.get(entry)
}

export function storeChoice(entry: string, choice: Choice): boolean {
  choices.set(entry, choice)
  const written = writeChoice(entry, choice)
  for (const listener of listeners) listener()
  return written
}

export function subscribeChoices(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function forgetChoicesInMemory() {
  choices.clear()
}
