import { useId, useState } from 'react'
import type { calendarFileResponse } from '@/api/generated/api'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

/** Saves the calendar file of a gathering as `gathering.ics`. `load` fetches the file through the route of the personal link, whose secret travels only in the `Authorization` header. */
export function CalendarDownload({ load }: { load: () => Promise<calendarFileResponse> }) {
  const translate = useTranslate()
  const [failed, setFailed] = useState(false)
  const hintId = useId()

  async function save() {
    setFailed(false)
    const result = await load().catch(() => null)
    if (result?.status !== 200) {
      setFailed(true)
      return
    }
    const url = URL.createObjectURL(new Blob([result.data], { type: 'text/calendar;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'gathering.ics'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <Button type="button" variant="outline" aria-describedby={hintId} onClick={() => void save()}>
        {translate('response-calendar')}
      </Button>
      <p id={hintId} className="mt-2 text-sm text-muted-foreground">{translate('response-calendar-hint')}</p>
      <div role="alert" className="mt-2 empty:mt-0">
        {failed && <Alert variant="error">{translate('response-calendar-failed')}</Alert>}
      </div>
    </div>
  )
}
