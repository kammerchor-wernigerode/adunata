import { useId, useState } from 'react'
import { cancel } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

/** Asks before it cancels a gathering. The question says that only members with a mail about the gathering hear of it when the gathering lies in a project or `mailNotCertain` holds, which means that an invitation is not notified yet, that a mail of a project named the gathering to a member without a notified invitation or that the invitations are not known yet. The question keeps the wording it opened with, so the organizer confirms what they read. */
export function CancelGathering({ gathering, mailNotCertain, onCancelled }: { gathering: Gathering; mailNotCertain: boolean; onCancelled: () => Promise<void> }) {
  const translate = useTranslate()
  const [question, setQuestion] = useState<'line-up-cancel-confirm' | 'gathering-cancel-confirm' | undefined>(undefined)
  const { pending, failed, submit } = useSubmission()
  const yesId = useId()
  return (
    <div className="mt-4 border-t border-border pt-4">
      {question ? (
        <div className="flex flex-col items-start gap-3">
          <p>{translate(question, { title: gathering.title })}</p>
          <div className="flex flex-wrap gap-3">
            <Button
              id={yesId}
              variant="outline"
              disabled={pending}
              onClick={() =>
                submit(async () => {
                  if ((await cancel(gathering.id)).status !== 204) return false
                  await onCancelled()
                  return true
                }, yesId)
              }
            >
              {translate('gathering-cancel-yes')}
            </Button>
            <Button variant="outline" onClick={() => setQuestion(undefined)}>
              {translate('member-cancel')}
            </Button>
          </div>
          <div role="alert" className="empty:hidden">
            {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
          </div>
        </div>
      ) : (
        <Button variant="outline" onClick={() => setQuestion(gathering.projectIds.length > 0 || mailNotCertain ? 'line-up-cancel-confirm' : 'gathering-cancel-confirm')}>
          {translate('gathering-cancel')}
        </Button>
      )}
    </div>
  )
}
