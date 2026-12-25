import { useEffect, useId } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { succeeded } from '@/lib/succeeded'

let retried: string | undefined
let running = false

export function useRetry() {
  const id = useId()
  const { pending, submit } = useSubmission()

  useEffect(() => {
    const button = document.getElementById(id)
    const retriedIsGone = retried !== undefined && !document.getElementById(retried)
    if (retriedIsGone && button && focusRestsOn(button)) {
      button.focus()
      retried = id
    }
    return () => {
      if (!running) queueMicrotask(() => forget(id))
    }
  }, [id])

  function retry(reload: () => Promise<boolean>) {
    return submit(async () => {
      retried = id
      running = true
      const loaded = await succeeded(reload)
      running = false
      if (loaded) retried = undefined
      return loaded
    }, id)
  }

  return { id, pending, retry }
}

function forget(id: string) {
  if (retried === id) retried = undefined
}
