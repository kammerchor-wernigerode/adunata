import { notifyManager } from '@tanstack/react-query'
import { Alert, AlertAction } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { laterRetryRuns, useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad } from '@/lib/dataOf'

type Reloaded = { status: string; data: unknown } | false

export function LoadFailed({ retry, focusAfterwards }: { retry: () => Promise<Reloaded | Reloaded[]>; focusAfterwards: string }) {
  const translate = useTranslate()
  const { id, pending, retry: run } = useRetry()

  async function reload() {
    const loaded = loadedAgain(await retry())
    if (loaded) {
      await resultRendered()
      focusHeading()
    }
    return loaded
  }

  function focusHeading() {
    if (laterRetryRuns(id)) return
    const heading = document.getElementById(focusAfterwards) ?? document.querySelector<HTMLElement>('main h1')
    if (heading && (document.activeElement?.id === id || focusRestsOn(heading))) heading.focus()
  }

  return (
    <Alert variant="error">
      <p>{translate('error-unexpected')}</p>
      <AlertAction>
        <Button id={id} type="button" variant="outline" disabled={pending} onClick={() => run(reload)}>
          {translate('error-retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

function resultRendered() {
  return new Promise<void>((resolve) => notifyManager.schedule(resolve))
}

function loadedAgain(result: Reloaded | Reloaded[]): boolean {
  if (Array.isArray(result)) return result.every(loadedAgain)
  return result === false || !failedToLoad(result)
}
