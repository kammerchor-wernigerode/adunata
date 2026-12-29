import { Download } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { getOverviewCsvUrl } from '@/api/generated/api'
import { ActionLabel } from '@/components/ActionLabel'
import { ActionStatus } from '@/components/ActionStatus'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useActionSign } from '@/hooks/useActionSign'
import { useLocale, useTranslate } from '@/l10n/translate'
import { downloadId, useOverviewDownload } from './useOverviewDownload'

/** The link that downloads the overview as CSV file, with the notice that the file holds personal data. */
export function DownloadOverview({ gatheringId }: { gatheringId: number }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { action, failure, start } = useOverviewDownload(gatheringId)
  const sign = useActionSign(downloadId, action)
  const [openedWithFailure, setOpenedWithFailure] = useState(failure !== undefined)
  const address = getOverviewCsvUrl(gatheringId, { language: locale })

  function download(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    setOpenedWithFailure(false)
    void start(address)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" className="h-auto min-h-11 shrink py-2 whitespace-normal">
          <a id={downloadId} href={address} aria-describedby="download-overview-notice" aria-disabled={sign.pressed || undefined} onClick={download}>
            <ActionLabel sign={sign} runningText="running-download" icon={<Download aria-hidden="true" />}>
              {translate('overview-download')}
            </ActionLabel>
          </a>
        </Button>
        <ActionStatus sign={sign} runningText="running-download" />
        <p id="download-overview-notice" className="max-w-reading text-sm text-muted-foreground">
          {translate('overview-download-notice')}
        </p>
      </div>
      <div role={openedWithFailure ? undefined : 'alert'} className="mt-3 max-w-reading empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </div>
  )
}
