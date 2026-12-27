import { StatusSign, type ResponseStatus } from '@/participation/StatusSign'
import { useTranslate } from '@/l10n/translate'

export type { ResponseStatus }

/** Shows a status as its round sign and its word. The sign is decoration, so a screen reader reads the word alone. */
export function StatusBadge({ status }: { status: ResponseStatus }) {
  const translate = useTranslate()
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusSign status={status} />
      {translate(`status-${status}`)}
    </span>
  )
}
