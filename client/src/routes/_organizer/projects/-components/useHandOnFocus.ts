import { useCallback } from 'react'
import { focusButtonOrPage } from './focusButtonOrPage'

export function useHandOnFocus(buttonId: string) {
  return useCallback(
    (button: HTMLButtonElement) => () => {
      if (button !== document.activeElement) return
      queueMicrotask(() => focusButtonOrPage(buttonId))
    },
    [buttonId],
  )
}
