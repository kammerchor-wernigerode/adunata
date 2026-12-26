import { useEffect } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { resultRendered } from '@/lib/resultRendered'
import { succeeded } from '@/lib/succeeded'

let retried: string | undefined
const running = new Set<string>()
const mounted = new Set<string>()

export function useRetry(id: string) {
  const { pending, submit } = useSubmission()

  useEffect(() => {
    mounted.add(id)
    returnFocusTo(id)
    return () => {
      mounted.delete(id)
      if (!running.has(id)) queueMicrotask(() => forget(id))
    }
  }, [id])

  function retry(reload: () => Promise<boolean>) {
    return submit(
      async () => {
        retried = id
        running.add(id)
        const loaded = await succeeded(reload)
        running.delete(id)
        if (loaded) forget(id)
        else void resultRendered().then(() => returnFocusTo(mounted.has(id) ? id : [...mounted].at(-1)))
        return loaded
      },
      id,
      () => !laterRetryRuns(id),
    )
  }

  return { pending, retry }
}

export function laterRetryRuns(id: string) {
  return retried !== undefined && retried !== id && running.has(retried)
}

function returnFocusTo(id: string | undefined) {
  if (id === undefined || retried === undefined || running.has(retried)) return
  if (retried !== id && document.getElementById(retried)) return
  const button = document.getElementById(id)
  if (!button || !focusRestsOn(button)) return
  button.focus()
  retried = id
}

function forget(id: string) {
  if (retried === id) retried = undefined
}
