import { Download } from 'lucide-react'
import { getExportMemberUrl } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

export function ExportMember({ member }: { member: Member }) {
  const translate = useTranslate()
  const name = `${member.firstName} ${member.lastName}`
  return (
    <Section aria-labelledby="export-member-heading">
      <h2 id="export-member-heading" className="font-heading text-lg">
        {translate('member-export')}
      </h2>
      <p id="export-member-content" className="mt-2 wrap-anywhere">
        {translate('member-export-content', { name })}
      </p>
      <p id="export-member-notice" className="mt-2 mb-3 text-sm text-muted-foreground">
        {translate('overview-download-notice')}
      </p>
      <Button asChild variant="outline" className="h-auto min-h-11 shrink py-2 whitespace-normal">
        <a download href={getExportMemberUrl(member.id)} aria-describedby="export-member-content export-member-notice">
          <Download aria-hidden="true" />
          {translate('member-export-download')}
        </a>
      </Button>
    </Section>
  )
}
