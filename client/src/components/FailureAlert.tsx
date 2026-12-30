import { FailureText } from '@/components/FailureText'
import { Alert } from '@/components/ui/alert'
import { useReasonShown } from '@/hooks/shownReasons'
import type { Message } from '@/l10n/translate'
import { missingRecordOf } from '@/lib/missingRecords'

export function FailureAlert({ failure }: { failure: Message }) {
  useReasonShown(missingRecordOf(failure))
  return (
    <Alert variant="error">
      <FailureText failure={failure} />
    </Alert>
  )
}
