import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { getListMembersQueryOptions, getListOrganizersQueryOptions, useListMembers, useListOrganizers, useListSections } from '@/api/generated/api'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, nameFrom, type Step } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useLast } from '@/hooks/useLast'
import { useTranslate } from '@/l10n/translate'
import { reportMissing } from '@/lib/missingRecords'
import { answeredData, loadedData } from '@/lib/source'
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
  loader: async (load) => {
    const { queryClient } = load.context
    const [members, organizers] = await Promise.all([
      queryClient.query(getListMembersQueryOptions()),
      queryClient.query(getListOrganizersQueryOptions()),
    ])
    answeredData(organizers)
    const list = answeredData(members)
    if (list && !list.some((member) => String(member.id) === load.params.memberId)) reportMissing('member', load)
  },
  remountDeps: ({ params }) => params,
  component: EditMemberPage,
})

function EditMemberPage() {
  const translate = useTranslate()
  const { memberId } = Route.useParams()
  const members = useListMembers()
  const organizers = useListOrganizers()
  const sections = useListSections()
  const [asking, setAsking] = useState(false)
  const list = loadedData(members)
  const organizerIds = loadedData(organizers)
  const current = list?.find((candidate) => String(candidate.id) === memberId)
  const member = useLast(current)
  if (!list || !organizerIds) return null
  if (!member) return <NotFound data="member" />
  return (
    <>
      <RecordGone record="member" gone={!current && !asking} />
      <LastState queries={[members, organizers, sections]} />
      <PageTitle title={translate('member-edit-title', { name: `${member.firstName} ${member.lastName}` })} />
      <NarrowColumn>
        <MemberForm member={member} organizer={organizerIds.includes(member.id)} onDeleteQuestionChange={setAsking} />
      </NarrowColumn>
    </>
  )
}
