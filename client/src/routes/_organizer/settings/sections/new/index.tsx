import { createFileRoute } from '@tanstack/react-router'
import { useId } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions, useListMembers, useListSections } from '@/api/generated/api'
import { destinationSteps, sectionsStep } from '@/app/steps'
import { LastState } from '@/components/LastState'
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
  const sections = useListSections()
  const members = useListMembers()
  return (
    <>
      <LastState queries={[sections, members]} />
      <PageTitle id={titleId} title={translate('section-new-title')} />
      <NarrowColumn>
        <SectionForm titleId={titleId} />
      </NarrowColumn>
    </>
  )
}
