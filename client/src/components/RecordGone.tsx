import { FailureText } from '@/components/FailureText'
import { Alert } from '@/components/ui/alert'
import { useRecordGone, useShowsReason } from '@/hooks/shownReasons'
import { missingRecords, type RecordKind } from '@/lib/missingRecords'

export function RecordGone({ record, gone }: { record: RecordKind; gone: boolean }) {
  const named = useShowsReason(record)
  useRecordGone(gone ? record : undefined)
  return (
    <div role="alert" className="empty:hidden">
      {gone && !named && (
        <Alert variant="error">
          <FailureText failure={{ id: missingRecords[record].gone }} />
        </Alert>
      )}
    </div>
  )
}
