import { calendarFile } from '@/api/generated/api'
import { Section } from '@/components/Section'
import { useSubmission } from '@/hooks/useSubmission'
import { CalendarDownload } from '@/participation/CalendarDownload'
import { authorization } from '@/participation/personalLink'

export function CalendarSection({ secret }: { secret: string }) {
  const submission = useSubmission({ sharedKey: `calendar-download/${secret}` })
  return (
    <Section>
      <CalendarDownload id="download-calendar" submission={submission} load={() => calendarFile(authorization(secret))} />
    </Section>
  )
}
