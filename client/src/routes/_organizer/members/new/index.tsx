import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { MemberForm } from '../-components/MemberForm'

export const Route = createFileRoute('/_organizer/members/new/')({
  staticData: { steps: [destinationSteps.members, { to: '/members/new', text: 'member-new-title' }] },
  component: NewMemberPage,
})

function NewMemberPage() {
  const translate = useTranslate()
  return (
    <>
      <PageTitle title={translate('member-new-title')} />
      <NarrowColumn>
        <MemberForm />
      </NarrowColumn>
    </>
  )
}
