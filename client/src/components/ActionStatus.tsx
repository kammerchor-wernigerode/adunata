import type { ActionSign } from '@/hooks/useActionSign'
import { useTranslate } from '@/l10n/translate'

export function ActionStatus({ sign, runningText }: { sign: ActionSign; runningText: string }) {
  const translate = useTranslate()
  return (
    <span role="status" className="sr-only">
      {sign.shown && translate(runningText)}
    </span>
  )
}
