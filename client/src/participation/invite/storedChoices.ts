import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage } from '@/lib/browserStorage'
import type { Choice } from './ChoiceStep'

const oldKeyPrefix = 'adunata.invite-choice.'

type StoredChoices = { choices: Record<string, Choice>; latest: string | undefined; refused: string[]; clearings: number }

function isChoice(value: unknown): value is Choice {
  if (typeof value !== 'object' || value === null) return false
  const { ticked, search, view } = value as Record<string, unknown>
  return Array.isArray(ticked) && ticked.every((id) => typeof id === 'string') && typeof search === 'string' && (view === 'all' || view === 'selected')
}

function isChoices(value: unknown): value is StoredChoices['choices'] {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(isChoice)
}

function noChoices(): StoredChoices {
  return { choices: {}, latest: undefined, refused: [], clearings: 0 }
}

function parseChoices(text: string): StoredChoices | undefined {
  const choices: unknown = JSON.parse(text)
  return isChoices(choices) ? { ...noChoices(), choices } : undefined
}

function formatChoices({ choices, refused }: StoredChoices): string {
  return JSON.stringify(Object.fromEntries(Object.entries(choices).filter(([entry]) => !refused.includes(entry))))
}

function dropRefusedChoice() {
  useStoredChoices.persist.clearStorage()
  useStoredChoices.setState(({ latest, refused }) => (latest === undefined ? {} : { refused: [...refused, latest] }))
}

export const useStoredChoices = create<StoredChoices>()(
  persist(noChoices, {
    name: 'adunata.invite-choices',
    storage: browserStorage(() => sessionStorage, { parse: parseChoices, format: formatChoices, onRefusal: dropRefusedChoice }),
  }),
)

export function storedChoice(entry: string): Choice | undefined {
  return useStoredChoices.getState().choices[entry]
}

export function storeChoice(entry: string, choice: Choice): boolean {
  useStoredChoices.setState(({ choices, refused }) => ({
    choices: { ...choices, [entry]: choice },
    latest: entry,
    refused: refused.filter((other) => other !== entry),
  }))
  return !useStoredChoices.getState().refused.includes(entry)
}

function removeChoicesOfOldForm() {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(oldKeyPrefix)) sessionStorage.removeItem(key)
  } catch {
    return
  }
}

export function choiceClearings(): number {
  return useStoredChoices.getState().clearings
}

export function clearStoredChoices(): void {
  useStoredChoices.setState(({ clearings }) => ({ ...noChoices(), clearings: clearings + 1 }))
  useStoredChoices.persist.clearStorage()
  removeChoicesOfOldForm()
}
