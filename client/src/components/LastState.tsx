import { AlertRegion } from '@/components/AlertRegion'
import { LoadFailed } from '@/components/LoadFailed'
import { useTranslate } from '@/l10n/translate'
import { type AreaQuery, loadAgain, outOfDate } from '@/lib/source'

export const lastStateId = 'last-state'

export function LastState({ queries, areas }: { queries: AreaQuery[]; areas?: string[] }) {
  const translate = useTranslate()
  const old = outOfDate(queries)
  const stands = old.length > 0
  return (
    <>
      <AlertRegion className="sr-only">{stands && translate('error-last-state')}</AlertRegion>
      {stands && <LoadFailed kind="warning" retry={() => loadAgain(old)} focusAfterwards={lastStateId} alsoReloads={areas} announcedElsewhere />}
    </>
  )
}
