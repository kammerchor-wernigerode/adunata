import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions, useListSections } from '@/api/generated/api'
import type { Section } from '@/api/generated/model'
import { destinationSteps, nameFrom, sectionsStep, type Step } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { reportMissing } from '@/lib/missingRecords'
import { answeredData, loadedData } from '@/lib/source'
import { SectionForm } from '../-components/SectionForm'

const sectionStep: Step = {
  to: '/settings/sections/$sectionId',
  name: ({ sectionId }) => nameFrom(getListSectionsQueryOptions(), (sections) => sections.find(({ id }) => String(id) === sectionId)?.name),
}

export const Route = createFileRoute('/_organizer/settings/sections/$sectionId/')({
  staticData: { steps: [destinationSteps.settings, sectionsStep, sectionStep] },
  loader: async (load) => {
    const { queryClient } = load.context
    const [sections] = await Promise.all([queryClient.query(getListSectionsQueryOptions()), queryClient.prefetchQuery(getListMembersQueryOptions())])
    const list = answeredData(sections)
    if (list && !list.some((section) => String(section.id) === load.params.sectionId)) reportMissing('section', load)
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
  const list = loadedData(sections)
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
