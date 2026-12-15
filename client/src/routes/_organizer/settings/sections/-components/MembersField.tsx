import { type Dispatch, type KeyboardEvent, type SetStateAction, useRef, useState } from 'react'
import { useListMembers, useListSections } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { SearchField } from '@/components/SearchField'
import { Button } from '@/components/ui/button'
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { usePausedValue } from '@/hooks/usePausedValue'
import { useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { inSection } from '@/lib/sectionFilter'
import { matchesName } from '@/lib/matchesName'
import { SectionMemberRow } from './SectionMemberRow'

/** The ticks that differ from the stored section of their member, by member id. */
export type Ticks = Record<number, boolean>

type View = 'all' | 'none' | 'selected'

type MembersFieldProps = { sectionId?: number; ticks: Ticks; onTicksChange: Dispatch<SetStateAction<Ticks>> }

const announcePause = 500

function keepEnterFromSaving(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'search') event.preventDefault()
}

/** The list "Members" of the form of a section, where a tick puts a member into the section. A row stays in place when its tick changes, because only a change of the search or of "Show" decides again which rows stand. */
export function MembersField({ sectionId, ticks, onTicksChange }: MembersFieldProps) {
  const translate = useTranslate()
  const membersQuery = useListMembers()
  const sectionsQuery = useListSections()
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')
  const [shownTicked, setShownTicked] = useState<number[]>([])
  const searchArea = useRef<HTMLDivElement>(null)
  const failed = failedToLoad(membersQuery) || failedToLoad(sectionsQuery)
  const members = failed ? undefined : dataOf(membersQuery.data)
  const sections = failed ? undefined : dataOf(sectionsQuery.data)
  const listed = members ?? []
  const isStored = (member: Member) => sectionId !== undefined && member.sectionId === sectionId
  const isTicked = (member: Member) => ticks[member.id] ?? isStored(member)
  const ticked = listed.filter(isTicked)
  const moving = ticked.filter((member) => !isStored(member) && !inSection(member, 'none')).length
  const losing = listed.filter((member) => isStored(member) && !isTicked(member)).length
  const statusLine = [
    translate('section-members-status', { selected: ticked.length, total: listed.length }),
    ...(moving > 0 ? [translate('section-members-status-moving', { count: moving })] : []),
    ...(losing > 0 ? [translate('section-members-status-losing', { count: losing })] : []),
  ].join(', ')
  const announced = usePausedValue(statusLine, announcePause)

  if (failed) return <LoadFailed retry={() => Promise.all([failedToLoad(membersQuery) && membersQuery.refetch(), failedToLoad(sectionsQuery) && sectionsQuery.refetch()])} />
  if (!members || !sections || members.length === 0) return null

  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))
  const inView = listed.filter((member) => (view === 'none' ? inSection(member, 'none') : view === 'selected' ? shownTicked.includes(member.id) : true))
  const rows = inView.filter((member) => matchesName(member, search))

  function remember() {
    setShownTicked(ticked.map((member) => member.id))
  }

  function find(next: string) {
    remember()
    setSearch(next)
  }

  function choose(next: View) {
    remember()
    setView(next)
  }

  function tick(member: Member, on: boolean) {
    onTicksChange((current) => {
      const rest = { ...current }
      delete rest[member.id]
      return on === isStored(member) ? rest : { ...rest, [member.id]: on }
    })
  }

  function reset() {
    setSearch('')
    setView('all')
    searchArea.current?.querySelector('input')?.focus()
  }

  return (
    <FieldSet className="min-w-0 gap-3" onKeyDown={keepEnterFromSaving}>
      <FieldLegend>{translate('section-members')}</FieldLegend>
      <FieldDescription>{translate('section-members-hint')}</FieldDescription>
      <div ref={searchArea}>
        <SearchField label={translate('invite-search')} placeholder={translate('overview-search')} value={search} onChange={find} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span id="section-members-view-label" className="text-sm text-muted-foreground">
          {translate('members-filter')}
        </span>
        <RadioGroup variant="chip" className="w-auto" value={view} onValueChange={(value) => choose(value as View)} aria-labelledby="section-members-view-label">
          <RadioGroupChip value="all">{translate('members-filter-all')}</RadioGroupChip>
          <RadioGroupChip value="none">{translate('section-members-no-section')}</RadioGroupChip>
          <RadioGroupChip value="selected">{translate('section-members-selected')}</RadioGroupChip>
        </RadioGroup>
      </div>
      <p className="text-sm text-muted-foreground">{statusLine}</p>
      <p role="status" className="sr-only">
        {announced}
      </p>
      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p>{translate('section-members-empty')}</p>
          <Button type="button" variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" onClick={reset}>
            {translate('section-members-reset')}
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {rows.map((member) => (
            <SectionMemberRow
              key={member.id}
              member={member}
              inThisSection={isStored(member)}
              otherSection={isStored(member) ? undefined : sectionNames.get(member.sectionId ?? 0)}
              ticked={isTicked(member)}
              onTick={(on) => tick(member, on)}
            />
          ))}
        </ul>
      )}
    </FieldSet>
  )
}
