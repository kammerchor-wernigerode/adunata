import { createFileRoute } from '@tanstack/react-router'
import { getListMembersQueryOptions, getListSectionsQueryOptions } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { SectionForm } from '../-components/SectionForm'

export const Route = createFileRoute('/_organizer/settings/sections/new/')({
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.prefetchQuery(getListMembersQueryOptions()), queryClient.prefetchQuery(getListSectionsQueryOptions())]),
  staticData: { width: 'reading' },
  component: NewSectionPage,
})

function NewSectionPage() {
  const translate = useTranslate()
  return (
    <>
      <PageTitle title={translate('section-new-title')} />
      <SectionForm />
    </>
  )
}
