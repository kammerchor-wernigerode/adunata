import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { resultRendered } from '@/lib/resultRendered'
import { succeeded } from '@/lib/succeeded'

type Run = { id: string; page: string; knownIds: Set<string> }

let last: Run | undefined
const running = new Set<Run>()
const mounted = new Set<string>()

export function useRetry(id: string) {
  const { pending, submit } = useSubmission()
  const router = useRouter()

  useEffect(() => {
    mounted.add(id)
    if (buttonAfterLastRetry() === id) returnFocus(router.state.location.pathname)
    return () => {
      mounted.delete(id)
      const left = last
      if (left?.id === id && !running.has(left)) queueMicrotask(() => forget(left))
    }
  }, [id, router])

  function retry(reload: () => Promise<boolean>) {
    return submit(
      async () => {
        const run = { id, page: router.state.location.pathname, knownIds: new Set([...mounted, ...[...running].map((other) => other.id)]) }
        last = run
        running.add(run)
        const loaded = await succeeded(reload)
        running.delete(run)
        void resultRendered().then(() => {
          if (last !== run) return
          returnFocus(router.state.location.pathname)
          if (loaded) forget(run)
        })
        return loaded
      },
      id,
      () => !laterRetryRuns(id),
    )
  }

  return { pending, retry }
}

export function laterRetryRuns(id: string) {
  return last !== undefined && last.id !== id && running.has(last)
}

function buttonAfterLastRetry() {
  if (!last || mounted.has(last.id)) return last?.id
  const { knownIds } = last
  return [...mounted].find((id) => !knownIds.has(id))
}

function returnFocus(page: string) {
  if (!last || running.has(last)) return
  if (last.page !== page) return forget(last)
  const id = buttonAfterLastRetry()
  const button = id === undefined ? null : document.getElementById(id)
  if (id === undefined || !button || !focusRestsOn(button)) return
  button.focus()
  last = { ...last, id }
}

function forget(run: Run) {
  if (last === run) last = undefined
}
