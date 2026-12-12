import { useState } from 'react'
import { cancel } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

/** Asks before it cancels a gathering. In a project, or while an invitation is not notified yet, the question says that only members with a mail about the gathering hear of it. */
export function CancelGathering({ gathering, someNotNotified, onCancelled }: { gathering: Gathering; someNotNotified: boolean; onCancelled: () => Promise<void> }) {
  const translate = useTranslate()
  const [asking, setAsking] = useState(false)
  const { pending, failed, submit } = useSubmission()
  return (
    <div className="mt-4 border-t border-border pt-4">
      {asking ? (
        <div className="flex flex-col items-start gap-3">
          <p>{translate(gathering.projectIds.length > 0 || someNotNotified ? 'line-up-cancel-confirm' : 'gathering-cancel-confirm', { title: gathering.title })}</p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                submit(async () => {
                  if ((await cancel(gathering.id)).status !== 204) return false
                  await onCancelled()
                  return true
                })
              }
            >
              {translate('gathering-cancel-yes')}
            </Button>
            <Button variant="outline" onClick={() => setAsking(false)}>
              {translate('member-cancel')}
            </Button>
          </div>
          <div role="alert" className="empty:hidden">
            {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
          </div>
        </div>
      ) : (
        <Button variant="outline" onClick={() => setAsking(true)}>
          {translate('gathering-cancel')}
        </Button>
      )}
    </div>
  )
}
