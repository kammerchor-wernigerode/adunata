import { Link } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'
import { memberListSearch } from '@/lib/memberListStore'
import { missingRecords, type RecordKind } from '@/lib/missingRecords'

export function RecordLink({ record }: { record: RecordKind }) {
  const translate = useTranslate()
  const { link, to } = missingRecords[record]
  return (
    <Link to={to} params={true} search={to === '/members' ? memberListSearch() : {}} activeOptions={{ exact: true }}>
      {translate(link)}
    </Link>
  )
}
