import { Alert, AlertAction } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad } from '@/lib/dataOf'

type Reloaded = { status: string; data: unknown } | false

export function LoadFailed({ retry, focusAfterwards }: { retry: () => Promise<Reloaded | Reloaded[]>; focusAfterwards?: string }) {
  const translate = useTranslate()
  const { id, pending, retry: run } = useRetry()

  async function reload() {
    const loaded = loadedAgain(await retry())
    const target = loaded && focusAfterwards && document.getElementById(focusAfterwards)
    if (target && (document.activeElement?.id === id || focusRestsOn(target))) target.focus()
    return loaded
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

function loadedAgain(result: Reloaded | Reloaded[]): boolean {
  if (Array.isArray(result)) return result.every(loadedAgain)
  return result === false || !failedToLoad(result)
}
