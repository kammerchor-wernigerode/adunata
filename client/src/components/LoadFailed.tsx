import { Alert, AlertAction } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad } from '@/lib/dataOf'

type Reloaded = { status: string; data: unknown } | false

export function LoadFailed({ retry }: { retry: () => Promise<Reloaded | Reloaded[]> }) {
  const translate = useTranslate()
  const { id, pending, retry: run } = useRetry()
  return (
    <Alert variant="error">
      <p>{translate('error-unexpected')}</p>
      <AlertAction>
        <Button id={id} type="button" variant="outline" disabled={pending} onClick={() => run(async () => loadedAgain(await retry()))}>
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
