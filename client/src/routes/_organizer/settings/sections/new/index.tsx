import { createFileRoute } from '@tanstack/react-router'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { SectionForm } from '../-components/SectionForm'

export const Route = createFileRoute('/_organizer/settings/sections/new/')({ staticData: { width: 'reading' }, component: NewSectionPage })

function NewSectionPage() {
  const translate = useTranslate()
  return (
    <>
      <PageTitle title={translate('section-new-title')} />
      <SectionForm />
    </>
  )
}
