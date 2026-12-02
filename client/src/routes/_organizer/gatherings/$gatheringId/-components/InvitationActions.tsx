import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListInvitationsQueryKey,
  getOverviewQueryKey,
  useListInvitations,
  useOverview,
} from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { CancelGathering } from './CancelGathering'
import { InviteMembers } from './InviteMembers'

/** Invites members to a gathering and cancels it. An open gathering without invitations shows only this section, which then explains how inviting works. */
export function InvitationActions({ gathering }: { gathering: Gathering }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const invitations = useListInvitations(gathering.id)
  const [notice, setNotice] = useState('')
  const open = !gathering.cancelled && !gathering.ended
  const list = dataOf(invitations.data)
  const overview = useOverview(gathering.id)
  const nobody = open && dataOf(overview.data)?.rows.length === 0

  async function refresh(message: string) {
    await queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(gathering.id) })
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
    setNotice(message)
  }

  return (
    <Section aria-labelledby="invitations-heading">
      <h2 id="invitations-heading" className="mb-3">
        {translate(nobody ? 'overview-nobody-title' : 'invitations-title')}
      </h2>
      {nobody && <p className="mb-4">{translate('overview-nobody-text')}</p>}
      {open && list && <InviteMembers gathering={gathering} invited={list} onInvited={refresh} />}
      <p role="status" className="my-3 text-sm">
        {notice}
      </p>
      {open && (
        <CancelGathering
          gathering={gathering}
          onCancelled={async () => {
            await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
          }}
        />
      )}
    </Section>
  )
}
