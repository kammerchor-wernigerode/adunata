import { createFileRoute, Navigate, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import { getListMembersQueryOptions, getListOrganizersQueryOptions, useListMembers, useListOrganizers } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { destinationSteps, nameFrom, type Step } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { answeredData, loadedData } from '@/lib/source'
import { memberListSearch } from '@/roster/memberListStore'
import { MemberForm } from '../-components/MemberForm'

const memberStep: Step = {
  to: '/members/$memberId',
  name: ({ memberId }) =>
    nameFrom(getListMembersQueryOptions(), (members) => {
      const member = members.find(({ id }) => String(id) === memberId)
      return member && `${member.firstName} ${member.lastName}`
    }),
}

export const Route = createFileRoute('/_organizer/members/$memberId/')({
  staticData: { steps: [destinationSteps.members, memberStep] },
  loader: async ({ context: { queryClient }, params: { memberId } }) => {
    const [members, organizers] = await Promise.all([
      queryClient.query(getListMembersQueryOptions()),
      queryClient.query(getListOrganizersQueryOptions()),
    ])
    answeredData(organizers)
    const list = answeredData(members)
    if (list && !list.some((member) => String(member.id) === memberId)) throw redirect({ to: '/members', search: memberListSearch() })
  },
  remountDeps: ({ params }) => params,
  component: EditMemberPage,
})

function EditMemberPage() {
  const translate = useTranslate()
  const { memberId } = Route.useParams()
  const members = useListMembers()
  const organizers = useListOrganizers()
  const [asked, setAsked] = useState<Member>()
  const list = loadedData(members)
  const organizerIds = loadedData(organizers)
  if (!list || !organizerIds) return null
  const member = list.find((candidate) => String(candidate.id) === memberId) ?? asked
  if (!member) return <Navigate to="/members" search={memberListSearch()} />
  return (
    <>
      <PageTitle title={translate('member-edit-title', { name: `${member.firstName} ${member.lastName}` })} />
      <NarrowColumn>
        <MemberForm member={member} organizer={organizerIds.includes(member.id)} onDeleteQuestionChange={(open) => setAsked(open ? member : undefined)} />
      </NarrowColumn>
    </>
  )
}
