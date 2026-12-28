import { createContext, useContext } from 'react'

export type FrameKind = 'organizer' | 'narrow'

export const frameWidths: Record<FrameKind, string> = { organizer: 'max-w-frame', narrow: 'max-w-reading' }

export const FrameContext = createContext<FrameKind | undefined>(undefined)

export function useFrame() {
  return useContext(FrameContext)
}
