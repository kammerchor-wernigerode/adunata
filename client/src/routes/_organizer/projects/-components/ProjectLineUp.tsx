import { Link } from '@tanstack/react-router'
import { useListLineUp, useListSections } from '@/api/generated/api'
import type { LineUpMember, Section } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { LineUpNames } from './LineUpNames'

type Group = { id: number | undefined; name: string; members: LineUpMember[] }

/** The members per section in the order of the sections, those without a known section last. Sections without a member drop out. */
function groupBySection(members: LineUpMember[], sections: Section[]): Group[] {
  const known = new Set(sections.map((section) => section.id))
  return [
    ...sections.map((section) => ({ id: section.id, name: section.name, members: members.filter((member) => member.sectionId === section.id) })),
    { id: undefined, name: '', members: members.filter((member) => !known.has(member.sectionId ?? -1)) },
  ].filter((group) => group.members.length > 0)
}

/** The section "Line-up" of the page of a project: the count with the inactive members among it, the way to edit the line-up and the members in groups by section. */
export function ProjectLineUp({ projectId }: { projectId: number }) {
  const translate = useTranslate()
  const lineUp = useListLineUp(projectId)
  const sections = useListSections()
  const failed = failedToLoad(lineUp) || failedToLoad(sections)
  const members = failed ? undefined : dataOf(lineUp.data)
  const sectionList = failed ? undefined : dataOf(sections.data)
  const inactive = members?.filter((member) => !member.active).length ?? 0

  return (
    <section aria-labelledby="line-up-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="line-up-heading">{members ? translate('line-up-title', { count: members.length }) : translate('line-up-legend')}</h2>
        {inactive > 0 && <p className="text-muted-foreground">{translate('line-up-inactive', { count: inactive })}</p>}
      </div>
      <Button asChild variant="outline" className="h-auto min-h-11 w-fit max-w-full py-2 whitespace-normal">
        <Link to="/projects/$projectId/line-up" params={{ projectId: String(projectId) }}>
          {translate('line-up-edit')}
        </Link>
      </Button>
      {failed && (
        <LoadFailed
          retry={async () => {
            await Promise.all([lineUp.refetch(), sections.refetch()])
          }}
        />
      )}
      {members && members.length === 0 && <p className="text-muted-foreground">{translate('line-up-empty')}</p>}
      {members && members.length > 0 && sectionList?.length === 0 && <LineUpNames projectId={projectId} members={members} className="columns-[9rem_2] gap-x-6 @columns/page:columns-[14rem]" />}
      {members && members.length > 0 && sectionList && sectionList.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),1fr))] gap-x-6 gap-y-5">
          {groupBySection(members, sectionList).map((group) => (
            <div key={group.id ?? 'none'} className="min-w-0">
              <h3 className="mb-1 wrap-anywhere">
                {group.id === undefined
                  ? translate('line-up-no-section', { count: group.members.length })
                  : translate('line-up-group', { name: group.name, count: group.members.length })}
              </h3>
              <LineUpNames projectId={projectId} members={group.members} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
