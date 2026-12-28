import { Download } from 'lucide-react'
import { type MouseEvent, useRef, useState } from 'react'
import { getOverviewCsvUrl } from '@/api/generated/api'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useLocale, useTranslate } from '@/l10n/translate'
import { saveFile } from '@/lib/saveFile'
import { succeeded } from '@/lib/succeeded'

const timeLimitInMilliseconds = 30_000

/** The link that downloads the overview as CSV file, with the notice that the file holds personal data. */
export function DownloadOverview({ gatheringId }: { gatheringId: number }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const running = useRef(false)
  const [failed, setFailed] = useState(false)
  const address = getOverviewCsvUrl(gatheringId, { language: locale })

  async function download(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    if (running.current) return
    running.current = true
    setFailed(false)
    const saved = await succeeded(() => saveFrom(address))
    running.current = false
    setFailed(!saved)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" className="h-auto min-h-11 shrink py-2 whitespace-normal">
          <a href={address} aria-describedby="download-overview-notice" onClick={(event) => void download(event)}>
            <Download aria-hidden="true" />
            {translate('overview-download')}
          </a>
        </Button>
        <p id="download-overview-notice" className="max-w-reading text-sm text-muted-foreground">
          {translate('overview-download-notice')}
        </p>
      </div>
      <div role="alert" className="mt-3 max-w-reading empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </div>
  )
}

async function saveFrom(address: string): Promise<boolean> {
  const response = await fetch(address, { signal: AbortSignal.timeout(timeLimitInMilliseconds) })
  const name = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
  if (response.status !== 200 || !name) return false
  saveFile(await response.blob(), decodeURIComponent(name))
  return true
}
