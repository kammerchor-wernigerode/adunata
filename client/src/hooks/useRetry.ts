import { useEffect, useId } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { succeeded } from '@/lib/succeeded'

let retried: string | undefined
const running = new Set<string>()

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
      if (!running.has(id)) queueMicrotask(() => forget(id))
    }
  }, [id])

  function retry(reload: () => Promise<boolean>) {
    return submit(async () => {
      retried = id
      running.add(id)
      const loaded = await succeeded(reload)
      running.delete(id)
      if (loaded) forget(id)
      return loaded
    }, id)
  }

  return { id, pending, retry }
}

export function laterRetryRuns(id: string) {
  return retried !== undefined && retried !== id && running.has(retried)
}

function forget(id: string) {
  if (retried === id) retried = undefined
}
