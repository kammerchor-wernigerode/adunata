import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'

export type SkeletonShape = { sections: number; projects: boolean; lineUp: number }

const unknownShape: SkeletonShape = { sections: 0, projects: false, lineUp: 0 }

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0
}

function shapeIn(record: unknown): SkeletonShape | undefined {
  if (typeof record !== 'object' || record === null) return undefined
  const { sections, projects, lineUp } = record as Record<string, unknown>
  return isCount(sections) && typeof projects === 'boolean' && isCount(lineUp) ? { sections, projects, lineUp } : undefined
}

function parseShape(text: string): SkeletonShape | undefined {
  try {
    return shapeIn(JSON.parse(text))
  } catch {
    return undefined
  }
}

export const useSkeletonShape = create<SkeletonShape>()(
  persist(() => unknownShape, {
    name: 'adunata.skeleton-shape',
    storage: browserStorage(() => localStorage, { parse: parseShape, format: ({ sections, projects, lineUp }) => JSON.stringify({ sections, projects, lineUp }) }),
  }),
)

followOtherTabs(useSkeletonShape)

export function rememberShape(shape: Partial<SkeletonShape>): void {
  useSkeletonShape.setState(shape)
}
