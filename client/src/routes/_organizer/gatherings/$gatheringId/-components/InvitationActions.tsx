import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListProjectsQueryKey,
  useListInvitations,
  useListMembers,
  useListProjects,
  useOverview,
} from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { AddMember } from './AddMember'
import { CancelGathering } from './CancelGathering'

/** Row of links that stand side by side in a wide container and below each other in a narrow one. */
const linkRow = 'mb-4 flex flex-col items-start gap-3 @columns/page:flex-row @columns/page:flex-wrap'

/** Leads to the choice of members to invite and cancels a gathering. In a project it is named "At this gathering" and leads to the line-ups of its projects instead. An open gathering without invitations shows only this section, which then explains how members come to it. */
export function InvitationActions({ gathering }: { gathering: Gathering }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const inProject = gathering.projectIds.length > 0
  const invitations = useListInvitations(gathering.id)
  const open = !gathering.cancelled && !gathering.ended
  const members = useListMembers({ query: { enabled: open && !inProject } })
  const allProjects = useListProjects({ query: { enabled: inProject } })
  const invitedCount = useRouterState({ select: (state) => state.location.state.invited })
  const lineUpSaved = useArrivalNotice('lineUpSaved')
  const list = dataOf(invitations.data)
  const memberList = dataOf(members.data)
  const projectsFailed = inProject && failedToLoad(allProjects)
  const projects = inProject && !projectsFailed ? dataOf(allProjects.data)?.filter((project) => gathering.projectIds.includes(project.id)) : undefined
  const overview = useOverview(gathering.id)
  const rows = dataOf(overview.data)?.rows
  const nobody = open && rows?.length === 0
  const invitedIds = new Set(list?.map((invitation) => invitation.memberId))
  const candidates = memberList?.filter((member) => member.active && !invitedIds.has(member.id))
  const heading = inProject ? (nobody ? 'line-up-nobody-title' : 'line-up-at-gathering') : nobody ? 'overview-nobody-title' : 'invitations-title'

  return (
    <Section aria-labelledby="invitations-heading">
      <h2 id="invitations-heading" className="mb-3">
        {translate(heading)}
      </h2>
      {invitedCount !== undefined && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {translate('invitations-sent', { count: invitedCount })}
        </Alert>
      )}
      {lineUpSaved !== undefined && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {lineUpSaved > 0 ? translate('line-up-saved-joined', { count: lineUpSaved }) : translate('line-up-saved')}
        </Alert>
      )}
      {nobody && !inProject && <p className="mb-4">{translate('overview-nobody-text')}</p>}
      {projectsFailed && open && (
        <div className="mb-4">
          <LoadFailed retry={allProjects.refetch} />
        </div>
      )}
      {nobody && projects && (
        <>
          <p className="mb-4 wrap-anywhere">{translate('line-up-nobody-text', { names: joinPlaces(projects.map((project) => project.name), locale) })}</p>
          <div className={linkRow}>
            {projects.map((project) => (
              <Button key={project.id} asChild variant={projects.length === 1 ? 'default' : 'outline'} className="h-auto min-h-11 max-w-full py-2 whitespace-normal wrap-anywhere">
                <Link to="/projects/$projectId" params={{ projectId: String(project.id) }}>
                  {projects.length === 1 ? translate('line-up-to-project') : project.name}
                </Link>
              </Button>
            ))}
            <AddMember gatheringId={gathering.id} projects={projects} />
          </div>
        </>
      )}
      {open && !nobody && projects && (
        <div className={linkRow}>
          <AddMember gatheringId={gathering.id} projects={projects} />
        </div>
      )}
      {open && !inProject && list && candidates && candidates.length === 0 && (
        <p className="mb-4 text-muted-foreground">{translate('invitations-everyone-invited')}</p>
      )}
      {open && !inProject && list && candidates && candidates.length > 0 && (
        <Button asChild variant={list.length === 0 ? 'default' : 'outline'} className="mb-4 h-auto min-h-11 py-2 whitespace-normal">
          <Link to="/gatherings/$gatheringId/invite" params={{ gatheringId: String(gathering.id) }}>
            {translate(list.length === 0 ? 'invitations-invite-first' : 'invitations-invite-more')}
          </Link>
        </Button>
      )}
      {open && (
        <CancelGathering
          gathering={gathering}
          someNotNotified={rows === undefined || rows.some((row) => !row.notified)}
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
