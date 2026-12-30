import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  getGetGatheringCountsQueryKey,
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListInvitationsQueryKey,
  getListProjectsQueryKey,
  getOverviewQueryKey,
  useListInvitations,
  useListLineUpAt,
  useListMembers,
  useListSections,
  useOverview,
} from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { rememberShape } from '@/hooks/skeletonShape'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { useFocusAfterQuestion } from '@/hooks/useFocusAfterQuestion'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { type AreaQuery, availableData, loadMissing, stateOfAll } from '@/lib/source'
import { lineUpNotice } from '@/participation/lineUpNotice'
import { AddMember } from './AddMember'
import { CancelGathering } from './CancelGathering'
import { EditLineUpAt } from './EditLineUpAt'
import { TakenOutList } from './TakenOutList'

const cancelledStatementId = 'gathering-cancelled'

/** Row of links that stand side by side in a wide container and below each other in a narrow one. */
const linkRow = 'mb-4 flex flex-col items-start gap-3 @columns/page:flex-row @columns/page:flex-wrap'

/** Leads to the choice of members to invite and cancels a gathering. In a project it is named "At this gathering" and leads to the line-ups of its projects and to the line-up at this gathering instead, and lists the members taken out there. An open gathering without invitations shows only this section, which then explains how members come to it. A closed one leaves it out unless it holds a notice. */
export function InvitationActions({ gathering, deleted }: { gathering: Gathering; deleted: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const inProject = gathering.projectIds.length > 0
  const open = !gathering.cancelled && !gathering.ended
  const invitations = useListInvitations(gathering.id, { query: { enabled: open && !deleted } })
  const members = useListMembers({ query: { enabled: open && !inProject } })
  const lineUpAt = useListLineUpAt(gathering.id, { query: { enabled: open && inProject && !deleted } })
  const sections = useListSections({ query: { enabled: open && inProject } })
  const needed: AreaQuery[] = inProject ? [invitations, lineUpAt, sections] : [invitations, members]
  const neededState = stateOfAll(needed)
  const invitedCount = useRouterState({ select: (state) => state.location.state.invited })
  const lineUpSaved = useArrivalNotice('lineUpSaved')
  const takenOff = useArrivalNotice('takenOff')
  const gatheringLineUpSaved = useArrivalNotice('gatheringLineUpSaved')
  const savedGathering = useArrivalNotice('savedGathering')
  const savedSpan = useGatheringSpan(savedGathering)
  const focusAfterCancellation = useFocusAfterSave(!gathering.cancelled)
  const [asking, setAsking] = useState(false)
  const offersCancellation = open || asking
  useFocusAfterQuestion(asking, offersCancellation ? 'offered' : 'none', cancelledStatementId)
  const list = availableData(invitations)
  const memberList = availableData(members)
  const lineUp = availableData(lineUpAt)
  const sectionList = availableData(sections)
  const lineUpSize = lineUp?.length
  const projects = inProject ? gathering.projects : undefined
  const overview = useOverview(gathering.id, { query: { enabled: !deleted } })
  const overviewData = availableData(overview)
  const nobody = open && list?.length === 0
  const invitedIds = new Set(list?.map((invitation) => invitation.memberId))
  const candidates = memberList?.filter((member) => member.active && !invitedIds.has(member.id))
  const heading = inProject ? (nobody ? 'line-up-nobody-title' : 'line-up-at-gathering') : nobody ? 'overview-nobody-title' : 'invitations-title'

  useEffect(() => {
    if (inProject) rememberShape({ projects: true })
  }, [inProject])

  useEffect(() => {
    if (inProject && lineUpSize !== undefined) rememberShape({ lineUp: lineUpSize })
  }, [inProject, lineUpSize])

  const hasNotice = [savedGathering, invitedCount, lineUpSaved, takenOff, gatheringLineUpSaved].some((notice) => notice !== undefined)
  if (!offersCancellation && !hasNotice && overviewData?.rows.length === 0) return null

  return (
    <Section aria-labelledby="invitations-heading">
      <h2 id="invitations-heading" tabIndex={-1} className="mb-3">
        {translate(heading)}
      </h2>
      {savedGathering && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {translate('gathering-saved', { title: savedGathering.title, span: savedSpan })}
        </Alert>
      )}
      {invitedCount !== undefined && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {translate('invitations-sent', { count: invitedCount })}
        </Alert>
      )}
      {lineUpSaved && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {lineUpNotice(translate, lineUpSaved)}
        </Alert>
      )}
      {takenOff && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {translate('taken-out-taken-off', { name: takenOff })}
        </Alert>
      )}
      {gatheringLineUpSaved && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus className="mb-4">
          {[
            ...(gatheringLineUpSaved.takenOff > 0 ? [translate('taken-out-saved', { count: gatheringLineUpSaved.takenOff })] : []),
            ...(gatheringLineUpSaved.takenBack > 0 ? [translate('taken-out-saved-back', { count: gatheringLineUpSaved.takenBack })] : []),
          ].join(' ')}
        </Alert>
      )}
      {open && (
        <Area
          name={translate(heading)}
          source={deleted && neededState === 'failed' ? 'loading' : neededState}
          skeleton={<Skeleton className="mb-4 h-11 w-48 rounded-lg" />}
          retry={() => loadMissing(needed)}
          headingId="invitations-heading"
        >
          {nobody && !inProject && <p className="mb-4 max-w-reading text-muted-foreground">{translate('overview-nobody-text')}</p>}
          {nobody && projects && (
            <>
              <p className="mb-4 max-w-reading wrap-anywhere text-muted-foreground">{translate('line-up-nobody-text', { count: projects.length, names: joinPlaces(projects.map((project) => project.name), locale) })}</p>
              <div className={linkRow}>
                {projects.map((project) => (
                  <Button key={project.id} asChild variant={projects.length === 1 ? 'default' : 'outline'} className="h-auto min-h-11 max-w-full py-2 whitespace-normal wrap-anywhere">
                    <Link to="/projects/$projectId" params={{ projectId: String(project.id) }}>
                      {projects.length === 1 ? translate('line-up-to-project') : project.name}
                    </Link>
                  </Button>
                ))}
                <AddMember gatheringId={gathering.id} projects={projects} />
                <EditLineUpAt gatheringId={gathering.id} />
              </div>
            </>
          )}
          {!nobody && projects && (
            <div className={linkRow}>
              <AddMember gatheringId={gathering.id} projects={projects} />
              <EditLineUpAt gatheringId={gathering.id} />
            </div>
          )}
          {projects && lineUp && sectionList && <TakenOutList gatheringId={gathering.id} lineUp={lineUp} sections={sectionList} />}
          {!inProject && list && candidates && candidates.length === 0 && (
            <p className="mb-4 max-w-reading text-muted-foreground">{translate('invitations-everyone-invited')}</p>
          )}
          {!inProject && list && candidates && candidates.length > 0 && (
            <Button asChild variant={list.length === 0 ? 'default' : 'outline'} className="mb-4 h-auto min-h-11 py-2 whitespace-normal">
              <Link to="/gatherings/$gatheringId/invite" params={{ gatheringId: String(gathering.id) }}>
                {translate(list.length === 0 ? 'invitations-invite-first' : 'invitations-invite-more')}
              </Link>
            </Button>
          )}
        </Area>
      )}
      {offersCancellation && (
        <CancelGathering
          onQuestionChange={setAsking}
          gathering={gathering}
          mailNotCertain={overviewData === undefined || overviewData.rows.some((row) => !row.notified) || overviewData.cancellationMails > overviewData.rows.length}
          onCancelled={async () => {
            focusAfterCancellation.focus(cancelledStatementId)
            await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getGetGatheringCountsQueryKey(gathering.id) })
            await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
            await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(getListProjectsQueryKey()[0]) })
          }}
        />
      )}
    </Section>
  )
}
