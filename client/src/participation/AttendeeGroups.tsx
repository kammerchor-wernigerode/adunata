import { useState } from 'react'
import type { Attendee, Attendees } from '@/api/generated/model'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

const shownAtFirst = 12

/** Each attendee with a key from the name, numbered from the second member of the same name on, because names need not be unique. */
function keyedByName(attendees: Attendee[]): [string, Attendee][] {
  const seen = new Map<string, number>()
  return attendees.map((attendee) => {
    const count = seen.get(attendee.name) ?? 0
    seen.set(attendee.name, count + 1)
    return [count === 0 ? attendee.name : `${attendee.name}#${count}`, attendee]
  })
}

/** Everyone who comes, under "Coming" and "Maybe" with a list each, and only counts for those who declined or have not answered. A heading without names is left out. A long list shows its first names and a button for the rest. The caller gives the groups their heading. */
export function AttendeeGroups({ attendees }: { attendees: Attendees }) {
  const translate = useTranslate()
  const [opened, setOpened] = useState<string[]>([])
  const groups = (['accepted', 'tentative'] as const)
    .map((status) => ({ status, names: attendees.coming.filter((attendee) => attendee.status === status) }))
    .filter(({ names }) => names.length > 0)

  function list(status: string, names: Attendee[]) {
    const all = opened.includes(status) || names.length <= shownAtFirst
    const shown = all ? names : names.slice(0, shownAtFirst - 1)
    return (
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {keyedByName(shown).map(([key, attendee]) => (
          <li key={key} className="max-w-full">
            <Badge variant="outline" className="h-auto max-w-full border-border px-2.5 text-sm font-medium whitespace-normal wrap-anywhere">
              {attendee.name}
            </Badge>
          </li>
        ))}
        {!all && (
          <li>
            <Button variant="secondary" size="sm" onClick={() => setOpened([...opened, status])} className="rounded-full">
              {translate('attendees-more', { count: names.length - shown.length })}
            </Button>
          </li>
        )}
      </ul>
    )
  }

  return (
    <>
      {groups.map(({ status, names }) => (
        <div key={status} className="mt-3">
          <h3 className="font-heading text-base font-(--font-weight-title)">{translate(`attendees-${status}`, { count: names.length })}</h3>
          {list(status, names)}
        </div>
      ))}
      <p className="mt-3 text-sm text-muted-foreground">
        {translate('attendees-others', { declined: attendees.declined, pending: attendees.pending })}
      </p>
    </>
  )
}
