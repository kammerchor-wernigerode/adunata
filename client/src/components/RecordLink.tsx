import { Link, useMatchRoute, useRouter } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'
import { missingRecords, type RecordKind } from '@/lib/missingRecords'

export function RecordLink({ record }: { record: RecordKind }) {
  const translate = useTranslate()
  const { memberListSearch } = useRouter().options.context
  const isOpenPage = useMatchRoute()
  const { link, to } = missingRecords[record]
  if (isOpenPage({ to })) return null
  return (
    <Link to={to} params={true} search={to === '/members' ? memberListSearch() : {}} activeOptions={{ exact: true }}>
      {translate(link)}
    </Link>
  )
}
