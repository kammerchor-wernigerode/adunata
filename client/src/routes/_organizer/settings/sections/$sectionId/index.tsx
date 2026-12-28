import { createFileRoute, Navigate, redirect } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions, useListSections } from '@/api/generated/api'
import type { Section } from '@/api/generated/model'
import { destinationSteps, nameFrom, sectionsStep, type Step } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { SectionForm } from '../-components/SectionForm'

const sectionStep: Step = {
  to: '/settings/sections/$sectionId',
  name: ({ sectionId }) => nameFrom(getListSectionsQueryOptions(), (sections) => sections.find(({ id }) => String(id) === sectionId)?.name),
}

export const Route = createFileRoute('/_organizer/settings/sections/$sectionId/')({
  staticData: { steps: [destinationSteps.settings, sectionsStep, sectionStep] },
  loader: async ({ context: { queryClient }, params: { sectionId } }) => {
    const [sections] = await Promise.all([queryClient.query(getListSectionsQueryOptions()), queryClient.prefetchQuery(getListMembersQueryOptions())])
    const list = dataOf(sections)
    if (list && !list.some((section) => String(section.id) === sectionId)) throw redirect({ to: '/settings/sections' })
  },
  remountDeps: ({ params }) => params,
  component: EditSectionPage,
})

function EditSectionPage() {
  const titleId = useId()
  const translate = useTranslate()
  const { sectionId } = Route.useParams()
  const sections = useListSections()
  const [asked, setAsked] = useState<Section>()
  const list = dataOf(sections.data)
  if (!list) return null
  const section = list.find((candidate) => String(candidate.id) === sectionId) ?? asked
  if (!section) return <Navigate to="/settings/sections" />
  return (
    <>
      <PageTitle id={titleId} title={translate('section-edit-title', { name: section.name })} />
      <NarrowColumn>
        <SectionForm titleId={titleId} section={section} onDeleteQuestionChange={(open) => setAsked(open ? section : undefined)} />
      </NarrowColumn>
    </>
  )
}
