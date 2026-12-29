import { useId } from 'react'
import type { calendarFileResponse } from '@/api/generated/api'
import { ActionButton } from '@/components/ActionButton'
import { Alert } from '@/components/ui/alert'
import { shownLongEnough } from '@/hooks/actionStore'
import type { Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { saveFile } from '@/lib/saveFile'

type CalendarDownloadProps = {
  id: string
  submission: ReturnType<typeof useSubmission>
  load: () => Promise<calendarFileResponse>
}

/** Saves the calendar file of a gathering as `gathering.ics`. `load` fetches the file through the route of the personal link, whose secret travels only in the `Authorization` header. */
export function CalendarDownload({ id, submission, load }: CalendarDownloadProps) {
  const translate = useTranslate()
  const { action, failure, submit } = submission
  const hintId = useId()

  async function save(): Promise<Outcome> {
    const result = await load()
    if (result.status !== 200) return messageOfAnswer(result, { gone: 'response-calendar-failed' })
    await shownLongEnough()
    saveFile(new Blob([result.data], { type: 'text/calendar;charset=utf-8' }), 'gathering.ics')
    return true
  }

  return (
    <div>
      <ActionButton id={id} type="button" variant="outline" action={action} runningText="running-download" aria-describedby={hintId} onClick={() => void submit(save, id)}>
        {translate('response-calendar')}
      </ActionButton>
      <p id={hintId} className="mt-2 text-sm text-muted-foreground">{translate('response-calendar-hint')}</p>
      <div role="alert" className="mt-2 empty:mt-0">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </div>
  )
}
