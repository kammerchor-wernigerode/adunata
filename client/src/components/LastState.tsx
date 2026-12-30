import { AlertRegion } from '@/components/AlertRegion'
import { lastStateId, LoadFailed } from '@/components/LoadFailed'
import { useTranslate } from '@/l10n/translate'
import { type AreaQuery, loadAgain, outOfDate } from '@/lib/source'

type LastStateProps = { queries: AreaQuery[]; reload?: typeof loadAgain; areas?: string[]; onRetryChange?: (running: boolean) => void }

export function LastState({ queries, reload = loadAgain, areas, onRetryChange }: LastStateProps) {
  const translate = useTranslate()
  const old = outOfDate(queries)
  const stands = old.length > 0

  function retry() {
    onRetryChange?.(true)
    return reload(old).finally(() => onRetryChange?.(false))
  }

  return (
    <>
      <AlertRegion className="sr-only">{stands && translate('error-last-state')}</AlertRegion>
      {stands && <LoadFailed kind="warning" retry={retry} focusAfterwards={lastStateId} alsoReloads={areas} announcedElsewhere />}
    </>
  )
}
