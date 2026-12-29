import { useId } from 'react'
import { calendarFile } from '@/api/generated/api'
import { Section } from '@/components/Section'
import { useSubmission } from '@/hooks/useSubmission'
import { CalendarDownload } from '@/participation/CalendarDownload'
import { authorization } from '@/participation/personalLink'

export function CalendarSection({ secret }: { secret: string }) {
  const id = useId()
  const submission = useSubmission()
  return (
    <Section>
      <CalendarDownload id={id} submission={submission} load={() => calendarFile(authorization(secret))} />
    </Section>
  )
}
