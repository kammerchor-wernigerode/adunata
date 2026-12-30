import { RecordLink } from '@/components/RecordLink'
import { type Message, useTranslate } from '@/l10n/translate'
import { missingRecordOf } from '@/lib/missingRecords'

export function FailureText({ failure }: { failure: Message }) {
  const translate = useTranslate()
  const record = missingRecordOf(failure)
  return (
    <p>
      {translate(failure.id, failure.args)}
      {record && (
        <>
          {' '}
          <RecordLink record={record} />
        </>
      )}
    </p>
  )
}
