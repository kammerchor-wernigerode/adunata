import { useEffect, useRef } from 'react'

export function useFocusAfterSave(busy: boolean, fallbackId?: string, pressedId?: string) {
  const pressed = useRef<string>(undefined)
  const target = useRef<string>(undefined)
  const formIsFree = useRef(true)
  const wasBusy = useRef(busy)

  useEffect(() => {
    if (busy && !wasBusy.current) {
      leaveMainArea()
      keepFocusOn(byId(pressedId))
    }
    wasBusy.current = busy
  }, [busy, pressedId])

  useEffect(() => {
    if (busy || target.current === undefined) return
    const element = byId(target.current) ?? byId(pressed.current) ?? byId(fallbackId)
    if (element && (focusRestsOn(element) || (formIsFree.current && focusIsInFormOf(element)))) element.focus()
    target.current = undefined
    formIsFree.current = true
  })

  return {
    press(id: string) {
      leaveMainArea()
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
  return !active || (!isMainArea(active) && active.contains(element))
}

function keepFocusOn(pressed: HTMLElement | null) {
  if (pressed && (focusRestsOn(pressed) || document.activeElement?.matches(':disabled'))) pressed.focus()
}

function leaveMainArea() {
  const active = document.activeElement
  if (active && isMainArea(active)) active.blur()
}

function isMainArea(element: Element): element is HTMLElement {
  return element.matches('main')
}

function focusIsInFormOf(element: HTMLElement) {
  const active = document.activeElement
  return active !== null && element.closest('form')?.contains(active) === true
}
