import { useState } from 'react'
import { Section } from '@/components/Section'
import type { Attendees as AttendeeList } from '@/api/generated/model'
import { StatusSign } from '@/components/StatusSign'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

const shownAtFirst = 12

/** Names of everyone who comes as tags. A tentative attendee has the sign for tentative before the name and a hidden word for screen readers. */
export function Attendees({ attendees }: { attendees: AttendeeList }) {
  const translate = useTranslate()
  const [all, setAll] = useState(false)
  const accepted = attendees.coming.filter((attendee) => attendee.status === 'accepted').length
  const tentative = attendees.coming.length - accepted
  const shown = all || attendees.coming.length <= shownAtFirst ? attendees.coming : attendees.coming.slice(0, shownAtFirst - 1)
  const hidden = attendees.coming.length - shown.length

  return (
    <Section aria-labelledby="attendees-heading">
      <h2 id="attendees-heading" className="mb-2">
        {translate('attendees-title', { accepted, tentative })}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {shown.map((attendee) => (
          <li key={attendee.name}>
            <Badge variant="secondary" className="px-3 font-medium">
              {attendee.status === 'tentative' && <StatusSign status="tentative" className="-ml-1.5" />}
              {attendee.name}
              {attendee.status === 'tentative' && <span className="sr-only"> ({translate('response-status-tentative')})</span>}
            </Badge>
          </li>
        ))}
        {hidden > 0 && (
          <li>
            <Button variant="secondary" size="sm" onClick={() => setAll(true)} className="rounded-full">
              {translate('attendees-more', { count: hidden })}
            </Button>
          </li>
        )}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">
        {translate('attendees-others', { declined: attendees.declined, pending: attendees.pending })}
      </p>
    </Section>
  )
}
