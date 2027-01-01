import { useState } from 'react'

export function useOnceSettled(running: boolean): boolean {
  const [settled, setSettled] = useState(!running)
  if (!running && !settled) setSettled(true)
  return settled || !running
}
