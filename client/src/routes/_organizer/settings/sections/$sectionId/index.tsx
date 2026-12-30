import { createFileRoute } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { getListMembersQueryOptions, getListSectionsQueryOptions, useListMembers, useListSections } from '@/api/generated/api'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, nameFrom, sectionsStep, type Step } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useLast } from '@/hooks/useLast'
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
  const members = useListMembers()
  const [asking, setAsking] = useState(false)
  const list = loadedData(sections)
  const current = list?.find((candidate) => String(candidate.id) === sectionId)
  const section = useLast(current)
  if (!list) return null
  if (!section) return <NotFound data="section" />
  return (
    <>
      <RecordGone record="section" gone={!current && !asking} />
      <LastState queries={[sections, members]} />
      <PageTitle id={titleId} title={translate('section-edit-title', { name: section.name })} />
      <NarrowColumn>
        <SectionForm titleId={titleId} section={section} onDeleteQuestionChange={setAsking} />
      </NarrowColumn>
    </>
  )
}
