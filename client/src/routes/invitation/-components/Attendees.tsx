import { useId } from 'react'
import type { Attendees as AttendeeList } from '@/api/generated/model'
import { AttendeeGroups } from '@/components/AttendeeGroups'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'

/** The section "Who is coming" of the response page. */
export function Attendees({ attendees }: { attendees: AttendeeList }) {
  const translate = useTranslate()
  const headingId = useId()
  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{translate('attendees-heading')}</h2>
      <AttendeeGroups attendees={attendees} />
    </Section>
  )
}
