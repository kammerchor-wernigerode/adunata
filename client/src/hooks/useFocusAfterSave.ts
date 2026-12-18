import { useEffect, useRef } from 'react'

export function useFocusAfterSave(busy: boolean) {
  const pressed = useRef<string>(undefined)
  const target = useRef<string>(undefined)

  useEffect(() => {
    if (busy || target.current === undefined) return
    document.getElementById(target.current)?.focus()
    target.current = undefined
  })

  return {
    press(id: string) {
      pressed.current = id
    },
    focus(id: string) {
      target.current = id
    },
    focusPressed() {
      target.current = target.current ?? pressed.current
    },
  }
}
