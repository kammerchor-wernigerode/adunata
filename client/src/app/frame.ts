import { createContext, useContext } from 'react'

export type FrameKind = 'organizer' | 'narrow'

export const frameWidths: Record<FrameKind, string> = { organizer: 'max-w-frame', narrow: 'max-w-reading' }

export const wideFormFrom = 62

export const blockWidth = 80

export const mainId = 'main-content'

export type Frame = { kind: FrameKind; failed: boolean; setFailed: (failed: boolean) => void }

export const FrameContext = createContext<Frame | undefined>(undefined)

export function useFrame() {
  return useContext(FrameContext)
}
