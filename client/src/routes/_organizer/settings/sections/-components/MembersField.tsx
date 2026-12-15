import { type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction, useRef, useState } from 'react'
import type { Section as EnsembleSection, Member } from '@/api/generated/model'
import { SearchField } from '@/components/SearchField'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { usePausedValue } from '@/hooks/usePausedValue'
import { type Translate, useTranslate } from '@/l10n/translate'
import { inSection } from '@/lib/sectionFilter'
import { matchesName } from '@/lib/matchesName'
import { SectionMemberRow } from './SectionMemberRow'

/** The ticks that differ from the stored section of their member, by member id. */
export type Ticks = Record<number, boolean>

type View = 'all' | 'none' | 'selected'

type MembersFieldProps = {
  sectionId?: number
  members: Member[]
  sections: EnsembleSection[]
  ticks: Ticks
  onTicksChange: Dispatch<SetStateAction<Ticks>>
  bar: ReactNode
}

const announcePause = 500

function keepEnterFromSaving(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'search') event.preventDefault()
}

function emptyMessage(translate: Translate, search: string, view: View): string {
  const term = search.trim()
  if (term && view !== 'all') return translate('members-empty-both', { term })
  if (term) return translate('members-empty-search', { term })
  return translate('members-empty-filter')
}

/** The list "Members" of the form of a section, where a tick puts a member into the section. Its controls stand on the page colour and its rows in a card that ends with `bar`. A row stays in place when its tick changes, because only a change of the search or of "Show" decides again which rows stand. */
export function MembersField({ sectionId, members, sections, ticks, onTicksChange, bar }: MembersFieldProps) {
  const translate = useTranslate()
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')
  const [shownTicked, setShownTicked] = useState<number[]>([])
  const searchArea = useRef<HTMLDivElement>(null)
  const isStored = (member: Member) => sectionId !== undefined && member.sectionId === sectionId
  const isTicked = (member: Member) => ticks[member.id] ?? isStored(member)
  const ticked = members.filter(isTicked)
  const moving = ticked.filter((member) => !isStored(member) && !inSection(member, 'none')).length
  const losing = members.filter((member) => isStored(member) && !isTicked(member)).length
  const statusLine = [
    translate('section-members-status', { selected: ticked.length, total: members.length }),
    ...(moving > 0 ? [translate('section-members-status-moving', { count: moving })] : []),
    ...(losing > 0 ? [translate('section-members-status-losing', { count: losing })] : []),
  ].join(', ')
  const announced = usePausedValue(statusLine, announcePause)
  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))
  const inView = members.filter((member) => (view === 'none' ? inSection(member, 'none') : view === 'selected' ? shownTicked.includes(member.id) : true))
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
      <Section className="flex flex-col gap-5">
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="max-w-full min-w-0 wrap-anywhere">{emptyMessage(translate, search, view)}</p>
            <Button type="button" variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" onClick={reset}>
              {translate('section-members-reset')}
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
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
        {bar}
      </Section>
    </FieldSet>
  )
}
