import type { FrameKind } from '@/app/frame'
import { PageNotice } from '@/app/PageNotice'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

export function Fault({ ownFrame }: { ownFrame: FrameKind }) {
  const translate = useTranslate()
  return (
    <PageNotice title={translate('error-fault-title')} ownFrame={ownFrame}>
      <p role="alert" className="mt-2 first:mt-0">
        {translate('error-fault')}
      </p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        {translate('error-reload-page')}
      </Button>
    </PageNotice>
  )
}
