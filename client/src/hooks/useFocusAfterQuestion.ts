import { useEffect, useRef } from 'react'

export function useFocusAfterQuestion(asking: boolean, view: string, targetId?: string) {
  const previous = useRef({ asking, view })

  useEffect(() => {
    const closedWithItsTrigger = previous.current.asking && !asking && previous.current.view !== view
    previous.current = { asking, view }
    if (!closedWithItsTrigger) return
    const target = targetId === undefined ? null : document.getElementById(targetId)
    ;(target ?? document.querySelector<HTMLElement>('main h1'))?.focus()
  }, [asking, view, targetId])
}
