import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'

type GroupChoices = { choices: Record<string, boolean> }

function isChoices(value: unknown): value is GroupChoices['choices'] {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((open) => typeof open === 'boolean')
  )
}

function parseChoices(text: string): GroupChoices | undefined {
  const choices: unknown = JSON.parse(text)
  return isChoices(choices) ? { choices } : undefined
}

export const useLineUpGroups = create<GroupChoices>()(
  persist((): GroupChoices => ({ choices: {} }), {
    name: 'adunata.line-up-open',
    storage: browserStorage(() => localStorage, { parse: parseChoices, format: ({ choices }) => JSON.stringify(choices) }),
  }),
)

followOtherTabs(useLineUpGroups)

export function foldGroup(group: string, open: boolean): void {
  useLineUpGroups.setState(({ choices }) => ({ choices: { ...choices, [group]: open } }))
}
