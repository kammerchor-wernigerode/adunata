import { useState } from 'react'
import type { Attendee, Attendees as AttendeeList } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

const shownAtFirst = 12

/** Everyone who comes, under "Coming" and "Maybe" with a list each, and only counts for those who declined or have not answered. A heading without names is left out. A long list shows its first names and a button for the rest. */
export function Attendees({ attendees }: { attendees: AttendeeList }) {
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
        {shown.map((attendee) => (
          <li key={attendee.name}>
            <Badge variant="outline" className="border-border px-2.5 text-sm font-normal">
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
    <Section aria-labelledby="attendees-heading">
      <h2 id="attendees-heading">{translate('attendees-heading')}</h2>
      {groups.map(({ status, names }) => (
        <div key={status} className="mt-3">
          <h3 className="font-sans text-base font-semibold">{translate(`attendees-${status}`, { count: names.length })}</h3>
          {list(status, names)}
        </div>
      ))}
      <p className="mt-3 text-sm text-muted-foreground">
        {translate('attendees-others', { declined: attendees.declined, pending: attendees.pending })}
      </p>
    </Section>
  )
}
