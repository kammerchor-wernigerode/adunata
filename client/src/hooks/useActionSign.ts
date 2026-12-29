import type { ActionState } from '@/hooks/actionStore'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export type ActionSign = { pressed: boolean; disabled: boolean; shown: boolean; spins: boolean; saysText: boolean }

export function useActionSign(id: string, action: ActionState | undefined): ActionSign {
  const reducedMotion = useReducedMotion()
  const running = action?.running === true
  const pressed = running && action.pressedId === id
  const shown = pressed && action.signSince !== undefined
  return { pressed, disabled: running && !pressed, shown, spins: shown && !reducedMotion, saysText: shown && reducedMotion }
}
