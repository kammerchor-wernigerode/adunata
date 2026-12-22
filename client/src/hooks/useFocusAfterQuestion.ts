import { useEffect, useRef } from 'react'

export function useFocusAfterQuestion(asking: boolean, view: string) {
  const previous = useRef({ asking, view })

  useEffect(() => {
    const closedWithItsTrigger = previous.current.asking && !asking && previous.current.view !== view
    previous.current = { asking, view }
    if (closedWithItsTrigger) document.querySelector<HTMLElement>('main h1')?.focus()
  }, [asking, view])
}
