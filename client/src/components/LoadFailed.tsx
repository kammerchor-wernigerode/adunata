import { Alert, AlertAction } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

export function LoadFailed({ retry }: { retry: () => Promise<unknown> }) {
  const translate = useTranslate()
  const { pending, submit } = useSubmission()
  return (
    <Alert variant="error">
      <p>{translate('error-unexpected')}</p>
      <AlertAction>
        <Button type="button" variant="outline" disabled={pending} onClick={() => submit(async () => {
          await retry()
          return true
        })}>
          {translate('error-retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}
