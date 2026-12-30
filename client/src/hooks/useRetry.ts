import { type AnyRouter, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { countPress } from '@/lib/aheadOfPress'
import { noAnswer } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'
import { succeeded } from '@/lib/succeeded'

type Run = { id: string; pageLeft: boolean; focusReturned: boolean; knownIds: Set<string>; reloadedIds: string[] | undefined; warningId: string | undefined }

let last: Run | undefined
const running = new Set<Run>()
const mounted = new Set<string>()

export function useRetry(id: string, reloadedIds?: string[], warningId?: string) {
  const { action, submit } = useSubmission()
  const router = useRouter()

  useEffect(() => {
    mounted.add(id)
    if (buttonAfterLastRetry() === id) returnFocus()
    return () => {
      mounted.delete(id)
      const left = last
      if (left?.id === id && left.focusReturned) queueMicrotask(() => forget(left))
    }
  }, [id])

  function retry(reload: (mayMoveFocus: () => boolean) => Promise<boolean>) {
    countPress()
    const loading = [...running].filter((other) => !other.pageLeft).map((other) => other.id)
    const run: Run = { id, pageLeft: false, focusReturned: false, knownIds: new Set([...mounted, ...loading]), reloadedIds, warningId }
    const mayMoveFocus = () => !run.pageLeft && !laterRetryRuns(id)
    return submit(
      async () => {
        last = run
        running.add(run)
        forgetWithPage(run, router)
        const loaded = await succeeded(() => reload(mayMoveFocus))
        running.delete(run)
        void resultRendered().then(() => {
          run.focusReturned = true
          if (last !== run) return
          returnFocus()
          if (!mounted.has(run.id)) forget(run)
        })
        return loaded || noAnswer
      },
      id,
      mayMoveFocus,
    )
  }

  return { action, retry }
}

function laterRetryRuns(id: string) {
  return last !== undefined && last.id !== id && running.has(last)
}

function buttonAfterLastRetry() {
  if (!last || mounted.has(last.id)) return last?.id
  const { knownIds, reloadedIds, warningId } = last
  const madeToAppear = [...mounted].find((id) => !knownIds.has(id) && (reloadedIds?.includes(id) ?? true))
  return madeToAppear ?? [...mounted].find((id) => id === warningId)
}

function returnFocus() {
  if (!last || running.has(last)) return
  const id = buttonAfterLastRetry()
  const button = id === undefined ? null : document.getElementById(id)
  if (id === undefined || !button || !focusRestsOn(button)) return
  button.focus()
  last.id = id
}

function forget(run: Run) {
  if (last === run) last = undefined
}

function forgetWithPage(run: Run, router: AnyRouter) {
  const { location, resolvedLocation } = router.state
  const page = addressOf(resolvedLocation ?? location)
  if (addressOf(location) !== page) {
    leavePage(run)
    return
  }
  const unsubscribe = router.subscribe('onBeforeLoad', ({ toLocation }) => {
    if (addressOf(toLocation) === page) return
    leavePage(run)
    unsubscribe()
  })
}

function addressOf({ pathname, hash }: { pathname: string; hash: string }) {
  return `${pathname}#${hash}`
}

function leavePage(run: Run) {
  run.pageLeft = true
  forget(run)
}
