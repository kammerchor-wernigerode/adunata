import { createFileRoute } from '@tanstack/react-router'
import { useId } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions } from '@/api/generated/api'
import { destinationSteps, sectionsStep } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { SectionForm } from '../-components/SectionForm'

export const Route = createFileRoute('/_organizer/settings/sections/new/')({
  staticData: { steps: [destinationSteps.settings, sectionsStep, { to: '/settings/sections/new', text: 'section-new-title' }] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.prefetchQuery(getListMembersQueryOptions()), queryClient.prefetchQuery(getListSectionsQueryOptions())]),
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
