import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useGetProject } from '@/api/generated/api'
import { destinationSteps, projectStep } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useLast } from '@/hooks/useLast'
import { useTranslate } from '@/l10n/translate'
import { dataUnlessGone, isGone } from '@/lib/source'
import { loadProject } from '../../-components/loadProject'
import { ProjectForm } from '../../-components/ProjectForm'

export const Route = createFileRoute('/_organizer/projects/$projectId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, { to: '/projects/$projectId/edit', text: 'breadcrumbs-edit' }] },
  loader: (load) => loadProject(load),
  remountDeps: ({ params }) => params,
  component: EditProjectPage,
})

function EditProjectPage() {
  const translate = useTranslate()
  const { projectId } = Route.useParams()
  const query = useGetProject(Number(projectId))
  const [asking, setAsking] = useState(false)
  const project = useLast(dataUnlessGone(query))
  if (!project) return null
  return (
    <>
      <RecordGone record="project" gone={isGone(query) && !asking} />
      <LastState queries={[query]} />
      <PageTitle title={translate('project-edit-title', { name: project.name })} />
      <NarrowColumn>
        <ProjectForm key={project.id} project={project} onDeleteQuestionChange={setAsking} />
      </NarrowColumn>
    </>
  )
}
