import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { ProjectForm } from '../-components/ProjectForm'

export const Route = createFileRoute('/_organizer/projects/new/')({
  staticData: { steps: [destinationSteps.gatherings, { to: '/projects/new', text: 'project-create-title' }] },
  component: NewProjectPage,
})

function NewProjectPage() {
  const translate = useTranslate()
  return (
    <>
      <PageTitle title={translate('project-create-title')} />
      <NarrowColumn>
        <ProjectForm />
      </NarrowColumn>
    </>
  )
}
