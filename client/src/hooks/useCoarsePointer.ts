import { useState } from 'react'

export function useCoarsePointer(): boolean {
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  return coarse
}
