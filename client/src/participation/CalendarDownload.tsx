import { useId, useState } from 'react'
import type { calendarFileResponse } from '@/api/generated/api'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { type Message, useTranslate } from '@/l10n/translate'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { saveFile } from '@/lib/saveFile'
import { orFallback } from '@/lib/succeeded'

/** Saves the calendar file of a gathering as `gathering.ics`. `load` fetches the file through the route of the personal link, whose secret travels only in the `Authorization` header. */
export function CalendarDownload({ load }: { load: () => Promise<calendarFileResponse> }) {
  const translate = useTranslate()
  const [failure, setFailure] = useState<Message>()
  const hintId = useId()

  async function save() {
    setFailure(undefined)
    const result = await orFallback(load, undefined)
    if (result?.status !== 200) {
      setFailure(result ? messageOfAnswer(result, { gone: 'response-calendar-failed' }) : noAnswer)
      return
    }
    saveFile(new Blob([result.data], { type: 'text/calendar;charset=utf-8' }), 'gathering.ics')
  }

  return (
    <div>
      <Button type="button" variant="outline" aria-describedby={hintId} onClick={() => void save()}>
        {translate('response-calendar')}
      </Button>
      <p id={hintId} className="mt-2 text-sm text-muted-foreground">{translate('response-calendar-hint')}</p>
      <div role="alert" className="mt-2 empty:mt-0">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </div>
  )
}
