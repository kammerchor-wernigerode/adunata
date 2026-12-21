import { useId } from 'react'
import { Alert, AlertAction } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad } from '@/lib/dataOf'

type Reloaded = { status: string; data: unknown } | false

export function LoadFailed({ retry }: { retry: () => Promise<Reloaded | Reloaded[]> }) {
  const translate = useTranslate()
  const { pending, submit } = useSubmission()
  const retryId = useId()
  return (
    <Alert variant="error">
      <p>{translate('error-unexpected')}</p>
      <AlertAction>
        <Button id={retryId} type="button" variant="outline" disabled={pending} onClick={() => submit(async () => loadedAgain(await retry()), retryId)}>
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
