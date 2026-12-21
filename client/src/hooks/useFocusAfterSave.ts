import { useEffect, useRef } from 'react'

export function useFocusAfterSave(busy: boolean) {
  const pressed = useRef<string>(undefined)
  const target = useRef<string>(undefined)
  const formIsFree = useRef(true)

  useEffect(() => {
    if (busy || target.current === undefined) return
    const element = byId(target.current) ?? byId(pressed.current)
    if (element && (focusRestsOn(element) || (formIsFree.current && focusIsInFormOf(element)))) element.focus()
    target.current = undefined
    formIsFree.current = true
  })

  return {
    press(id: string) {
      pressed.current = id
    },
    focus(id: string) {
      target.current = id
      formIsFree.current = true
    },
    returnTo(id: string) {
      target.current = id
      formIsFree.current = false
    },
    focusPressed() {
      target.current = target.current ?? pressed.current
    },
  }
}

function byId(id: string | undefined) {
  return id === undefined ? null : document.getElementById(id)
}

export function focusRestsOn(element: HTMLElement) {
  const active = document.activeElement
  return !active || active.contains(element)
}

function focusIsInFormOf(element: HTMLElement) {
  const active = document.activeElement
  return active !== null && element.closest('form')?.contains(active) === true
}
