import { createFileRoute } from '@tanstack/react-router'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { ProjectForm } from '../-components/ProjectForm'

export const Route = createFileRoute('/_organizer/projects/new/')({ staticData: { width: 'reading' }, component: NewProjectPage })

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
