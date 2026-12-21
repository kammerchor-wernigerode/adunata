import { useEffect, useRef } from 'react'

export function useFocusAfterSave(busy: boolean) {
  const pressed = useRef<string>(undefined)
  const target = useRef<string>(undefined)

  useEffect(() => {
    if (busy || target.current === undefined) return
    const element = byId(target.current) ?? byId(pressed.current)
    if (element && focusIsFreeFor(element)) element.focus()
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

function byId(id: string | undefined) {
  return id === undefined ? null : document.getElementById(id)
}

function focusIsFreeFor(element: HTMLElement) {
  const active = document.activeElement
  return !active || active.contains(element) || element.closest('form')?.contains(active) === true
}
