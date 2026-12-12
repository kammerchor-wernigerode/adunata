import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { getGetGatheringQueryKey, getListGatheringsQueryKey, getListProjectsQueryKey, useListInvitations, useListMembers, useOverview } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { CancelGathering } from './CancelGathering'

/** Leads to the choice of members to invite and cancels a gathering. An open gathering without invitations shows only this section, which then explains how inviting works. */
export function InvitationActions({ gathering }: { gathering: Gathering }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const invitations = useListInvitations(gathering.id)
  const open = !gathering.cancelled && !gathering.ended
  const members = useListMembers({ query: { enabled: open } })
  const invitedCount = useRouterState({ select: (state) => state.location.state.invited })
  const list = dataOf(invitations.data)
  const memberList = dataOf(members.data)
  const overview = useOverview(gathering.id)
  const nobody = open && dataOf(overview.data)?.rows.length === 0
  const invitedIds = new Set(list?.map((invitation) => invitation.memberId))
  const candidates = memberList?.filter((member) => member.active && !invitedIds.has(member.id))

  return (
    <Section aria-labelledby="invitations-heading">
      <h2 id="invitations-heading" className="mb-3">
        {translate(nobody ? 'overview-nobody-title' : 'invitations-title')}
      </h2>
      {invitedCount !== undefined && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {translate('invitations-sent', { count: invitedCount })}
        </Alert>
      )}
      {nobody && <p className="mb-4">{translate('overview-nobody-text')}</p>}
      {open && list && candidates && candidates.length === 0 && (
        <p className="mb-4 text-muted-foreground">{translate('invitations-everyone-invited')}</p>
      )}
      {open && list && candidates && candidates.length > 0 && (
        <Button asChild variant={list.length === 0 ? 'default' : 'outline'} className="mb-4 h-auto min-h-11 py-2 whitespace-normal">
          <Link to="/gatherings/$gatheringId/invite" params={{ gatheringId: String(gathering.id) }}>
            {translate(list.length === 0 ? 'invitations-invite-first' : 'invitations-invite-more')}
          </Link>
        </Button>
      )}
      {open && (
        <CancelGathering
          gathering={gathering}
          onCancelled={async () => {
            await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
            await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(getListProjectsQueryKey()[0]) })
          }}
        />
      )}
    </Section>
  )
}
