import { ChevronDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Section } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useTranslate } from '@/l10n/translate'
import { foldGroup, useLineUpGroups } from './lineUpStorage'

const twoGroupsInRem = 29.5

const membersToFold = 24

type ListedMember = { memberId: number; sectionId?: number | null }

type Group<Member> = { id: number | undefined; name: string; members: Member[] }

function groupBySection<Member extends ListedMember>(members: Member[], sections: Section[]): Group<Member>[] {
  const known = new Set(sections.map((section) => section.id))
  return [
    ...sections.map((section) => ({ id: section.id, name: section.name, members: members.filter((member) => member.sectionId === section.id) })),
    { id: undefined, name: '', members: members.filter((member) => !known.has(member.sectionId ?? -1)) },
  ].filter((group) => group.members.length > 0)
}

type MembersBySectionProps<Member> = {
  members: Member[]
  sections: Section[]
  foldPrefix?: string
  triggerText: (section: string | undefined, count: number) => string
  renderNames: (members: Member[], className?: string) => ReactNode
}

export function MembersBySection<Member extends ListedMember>({ members, sections, foldPrefix = '', triggerText, renderNames }: MembersBySectionProps<Member>) {
  const translate = useTranslate()
  const [measure, width] = useWidthInRem()
  const choices = useLineUpGroups((state) => state.choices)
  const folds = width < twoGroupsInRem && members.length >= membersToFold

  function group({ id, name, members: groupMembers }: Group<Member>) {
    const key = `${foldPrefix}${id ?? 'none'}`
    if (!folds) {
      return (
        <div key={key} className="min-w-0">
          <h3 className="mb-1 wrap-anywhere">
            {id === undefined ? translate('line-up-no-section', { count: groupMembers.length }) : translate('line-up-group', { name, count: groupMembers.length })}
          </h3>
          {renderNames(groupMembers)}
        </div>
      )
    }
    return (
      <Collapsible key={key} open={choices[key] ?? false} onOpenChange={(open) => foldGroup(key, open)} className="min-w-0">
        <h3>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="group h-auto min-h-11 w-full justify-start px-3 py-2 text-left font-heading font-(--font-weight-title) whitespace-normal wrap-anywhere aria-expanded:bg-card">
              {triggerText(id === undefined ? undefined : name, groupMembers.length)}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent>{renderNames(groupMembers)}</CollapsibleContent>
      </Collapsible>
    )
  }

  if (sections.length === 0) return renderNames(members, 'columns-[var(--container-name-column-narrow)_2] gap-x-6 @columns/page:columns-name-column')
  return (
    <div ref={measure} className="grid grid-cols-[repeat(auto-fill,minmax(min(var(--container-name-column),100%),1fr))] gap-x-6 gap-y-5">
      {groupBySection(members, sections).map(group)}
    </div>
  )
}
