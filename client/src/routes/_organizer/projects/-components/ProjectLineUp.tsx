import { Link } from '@tanstack/react-router'
import { notifyLineUp, remindLineUp, useListAsked, useListLineUp, useListProjectGatherings, useListSections } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { Button } from '@/components/ui/button'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Message, useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadAgain, loadedData } from '@/lib/source'
import { LineUpNames } from './LineUpNames'
import { MailLineUp } from './MailLineUp'
import { MembersBySection } from './MembersBySection'
import { takesResponses } from './takesResponses'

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
  const failed = failedToLoad(lineUp) || failedToLoad(sections)
  const members = failed ? undefined : loadedData(lineUp)
  const sectionList = failed ? undefined : loadedData(sections)
  const inactive = members?.filter((member) => !member.active).length ?? 0
  const notifiable = members?.filter((member) => member.notifiable) ?? []
  const remindable = members?.filter((member) => member.remindable) ?? []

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
              variant="outline"
              aria-disabled="true"
              aria-describedby="invite-members-reason"
              onClick={(event) => event.preventDefault()}
              className="h-auto min-h-11 max-w-full py-2 whitespace-normal aria-disabled:hover:bg-card aria-disabled:text-muted-foreground forced-colors:aria-disabled:border-[GrayText] forced-colors:aria-disabled:text-[GrayText]"
            >
              {translate('invite-title')}
            </Button>
          ) : (
            <Button asChild variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal">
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
      {members && members.length > 0 && sectionList && (
        <MembersBySection
          members={members}
          sections={sectionList}
          triggerText={(name, count) => (name === undefined ? translate('line-up-no-section-trigger', { count }) : translate('line-up-group-trigger', { name, count }))}
          renderNames={(shown, className) => <LineUpNames projectId={projectId} members={shown} className={className} />}
        />
      )}
    </section>
  )
}
