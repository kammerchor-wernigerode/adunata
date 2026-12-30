import { Link } from '@tanstack/react-router'
import { ChevronDownIcon } from 'lucide-react'
import { notifyLineUp, remindLineUp, useListAsked, useListLineUp, useListProjectGatherings, useListSections } from '@/api/generated/api'
import type { LineUpMember, Project, Section } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { type Message, useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadAgain, loadedData } from '@/lib/source'
import { LineUpNames } from './LineUpNames'
import { foldGroup, useLineUpGroups } from './lineUpStorage'
import { MailLineUp } from './MailLineUp'
import { takesResponses } from './takesResponses'

/** The width in rem from which two groups of 14 rem with their gap stand side by side. Below it the groups stand below each other. */
const wide = 29.5

/** The number of members of the line-up from which the groups fold in a narrow container. */
const foldFrom = 24

type Group = { id: number | undefined; name: string; members: LineUpMember[] }

/** The members per section in the order of the sections, those without a known section last. Sections without a member drop out. */
function groupBySection(members: LineUpMember[], sections: Section[]): Group[] {
  const known = new Set(sections.map((section) => section.id))
  return [
    ...sections.map((section) => ({ id: section.id, name: section.name, members: members.filter((member) => member.sectionId === section.id) })),
    { id: undefined, name: '', members: members.filter((member) => !known.has(member.sectionId ?? -1)) },
  ].filter((group) => group.members.length > 0)
}

/** The section "Line-up" of the page of a project: the count with the inactive members among it, the ways to invite members, to notify the members of the line-up who are not notified at any gathering of the project, to remind those who left a gathering unanswered and to set the line-up and the members in groups by section. Inviting stays disabled with its reason while no gathering of the project takes responses. Its "Try again" also loads the asked members again when they failed. In a narrow container a large line-up folds each group and remembers the choice on the device. */
export function ProjectLineUp({ project, warnedAbove, onSent }: { project: Project; warnedAbove: boolean; onSent: (notice: Message) => Promise<void> }) {
  const projectId = project.id
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const lineUp = useListLineUp(projectId)
  const asked = useListAsked(projectId)
  const sections = useListSections()
  const projectGatherings = useListProjectGatherings(projectId)
  const gatherings = failedToLoad(projectGatherings) ? undefined : loadedData(projectGatherings)
  const closed = gatherings !== undefined && !takesResponses(gatherings)
  const [measure, width] = useWidthInRem()
  const choices = useLineUpGroups((state) => state.choices)
  const failed = failedToLoad(lineUp) || failedToLoad(sections)
  const members = failed ? undefined : loadedData(lineUp)
  const sectionList = failed ? undefined : loadedData(sections)
  const inactive = members?.filter((member) => !member.active).length ?? 0
  const notifiable = members?.filter((member) => member.notifiable) ?? []
  const remindable = members?.filter((member) => member.remindable) ?? []
  const folds = width < wide && (members?.length ?? 0) >= foldFrom

  function group({ id, name, members: groupMembers }: Group) {
    const key = id === undefined ? 'none' : String(id)
    if (!folds) {
      return (
        <div key={key} className="min-w-0">
          <h3 className="mb-1 wrap-anywhere">
            {id === undefined ? translate('line-up-no-section', { count: groupMembers.length }) : translate('line-up-group', { name, count: groupMembers.length })}
          </h3>
          <LineUpNames projectId={projectId} members={groupMembers} />
        </div>
      )
    }
    return (
      <Collapsible key={key} open={choices[key] ?? false} onOpenChange={(open) => foldGroup(key, open)} className="min-w-0">
        <h3>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="group h-auto min-h-11 w-full justify-start px-3 py-2 text-left font-heading font-(--font-weight-title) whitespace-normal wrap-anywhere aria-expanded:bg-card">
              {id === undefined ? translate('line-up-no-section-trigger', { count: groupMembers.length }) : translate('line-up-group-trigger', { name, count: groupMembers.length })}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent>
          <LineUpNames projectId={projectId} members={groupMembers} />
        </CollapsibleContent>
      </Collapsible>
    )
  }

  return (
    <section aria-labelledby="line-up-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="line-up-heading" tabIndex={-1}>
          {members ? translate('line-up-title', { count: members.length }) : translate('line-up-legend')}
        </h2>
        {inactive > 0 && <p className="text-muted-foreground">{translate('line-up-inactive', { count: inactive })}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-3">
          {closed ? (
            <Button
              aria-disabled="true"
              aria-describedby="invite-members-reason"
              onClick={(event) => event.preventDefault()}
              className="h-auto min-h-11 max-w-full py-2 whitespace-normal aria-disabled:border-input aria-disabled:bg-card aria-disabled:text-muted-foreground forced-colors:aria-disabled:border-[GrayText] forced-colors:aria-disabled:text-[GrayText]"
            >
              {translate('invite-title')}
            </Button>
          ) : (
            <Button asChild className="h-auto min-h-11 max-w-full py-2 whitespace-normal">
              <Link to="/projects/$projectId/invite" params={{ projectId: String(projectId) }}>
                {translate('invite-title')}
              </Link>
            </Button>
          )}
          {notifiable.length > 0 && (
            <MailLineUp
              key="notify"
              recipients={notifiable}
              texts={{
                label: { id: 'notify-members', args: { count: notifiable.length } },
                title: { id: 'notify-title' },
                question: { id: 'line-up-notify-text', args: { count: notifiable.length, name: project.name } },
                consequence: notifiable.some((member) => member.linkActive) ? { id: 'line-up-notify-link' } : undefined,
                send: { id: 'notify-send' },
                sent: (count) => ({ id: 'notify-sent', args: { count } }),
              }}
              send={() => notifyLineUp(projectId, {})}
              onSent={onSent}
            />
          )}
          {remindable.length > 0 && (
            <MailLineUp
              key="remind"
              recipients={remindable}
              texts={{
                label: { id: 'line-up-remind', args: { count: remindable.length } },
                title: { id: 'line-up-remind-title' },
                question: { id: 'line-up-remind-text', args: { count: remindable.length } },
                send: { id: 'overview-remind-send' },
                sent: (count) => ({ id: 'reminders-sent', args: { count } }),
              }}
              send={() => remindLineUp(projectId, {})}
              onSent={onSent}
            />
          )}
          <Button asChild variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal">
            <Link to="/projects/$projectId/line-up" params={{ projectId: String(projectId) }}>
              {translate('line-up-set')}
            </Link>
          </Button>
        </div>
        {closed && (
          <p id="invite-members-reason" className="max-w-reading text-sm text-muted-foreground">
            {translate('project-invite-disabled')}
          </p>
        )}
      </div>
      <Area
        name={translate('line-up-legend')}
        source={failed ? 'failed' : 'loaded'}
        skeleton={null}
        retry={() => (failed ? Promise.all([lineUp.refetch(), sections.refetch(), failedToLoad(asked) && asked.refetch()]) : loadAgain([lineUp, sections]))}
        headingId="line-up-heading"
        alsoReloads={failed ? ['asked-heading'] : []}
        outOfDate={!warnedAbove && isAreaOutOfDate([lineUp, sections])}
      >
        {(lastState) => lastState}
      </Area>
      {members && members.length === 0 && <p className="max-w-reading text-muted-foreground">{translate('line-up-empty')}</p>}
      {members && members.length > 0 && sectionList?.length === 0 && <LineUpNames projectId={projectId} members={members} className="columns-[var(--container-name-column-narrow)_2] gap-x-6 @columns/page:columns-name-column" />}
      {members && members.length > 0 && sectionList && sectionList.length > 0 && (
        <div ref={measure} className="grid grid-cols-[repeat(auto-fill,minmax(min(var(--container-name-column),100%),1fr))] gap-x-6 gap-y-5">
          {groupBySection(members, sectionList).map(group)}
        </div>
      )}
    </section>
  )
}
