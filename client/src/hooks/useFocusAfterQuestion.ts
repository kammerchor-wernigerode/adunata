import { useEffect, useRef } from 'react'

export function useFocusAfterQuestion(asking: boolean, triggerIsGone: boolean) {
  const wasAsking = useRef(asking)

  useEffect(() => {
    if (wasAsking.current && !asking && triggerIsGone) document.querySelector<HTMLElement>('main h1')?.focus()
    wasAsking.current = asking
  }, [asking, triggerIsGone])
}
