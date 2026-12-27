import { createFileRoute } from '@tanstack/react-router'
import { useId } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions } from '@/api/generated/api'
import { NarrowColumn } from '@/components/NarrowColumn'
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
  const titleId = useId()
  const translate = useTranslate()
  return (
    <>
      <PageTitle id={titleId} title={translate('section-new-title')} />
      <NarrowColumn>
        <SectionForm titleId={titleId} />
      </NarrowColumn>
    </>
  )
}
