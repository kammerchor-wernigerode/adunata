import { useEffect, useId } from 'react'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { succeeded } from '@/lib/succeeded'

let phase: 'idle' | 'running' | 'failed' = 'idle'
const mounted = new Set<string>()

export function useRetry() {
  const id = useId()
  const { pending, submit } = useSubmission()

  useEffect(() => {
    mounted.add(id)
    const button = document.getElementById(id)
    if (phase !== 'idle' && button && focusRestsOn(button)) button.focus()
    if (phase === 'failed') phase = 'idle'
    return () => {
      mounted.delete(id)
    }
  }, [id])

  function retry(reload: () => Promise<boolean>) {
    return submit(async () => {
      phase = 'running'
      const loaded = await succeeded(reload)
      phase = loaded || mounted.size > 0 ? 'idle' : 'failed'
      return loaded
    }, id)
  }

  return { id, pending, retry }
}
