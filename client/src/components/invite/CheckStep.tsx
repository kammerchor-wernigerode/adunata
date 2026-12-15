import type { ReactNode } from 'react'
import type { Member, Section as SectionModel } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { namesPerSection } from './choice'

type CheckStepProps = {
  count: string
  details?: ReactNode
  chosen: Member[]
  everyone?: boolean
  sections: SectionModel[]
  pending: boolean
  failed: boolean
  onSend: () => void
  onBack: () => void
}

/** The step "Check", which names the count, the details below it and the chosen members per section before anything is sent. */
export function CheckStep({ count, details, chosen, everyone = false, sections, pending, failed, onSend, onBack }: CheckStepProps) {
  const translate = useTranslate()
  return (
    <Section className="flex flex-col gap-4">
      <p>{count}</p>
      {details}
      {everyone && <p className="font-semibold">{translate('invite-check-everyone')}</p>}
      <div className="flex flex-col gap-2">
        {namesPerSection(chosen, sections, translate('overview-filter-no-section')).map((group) => (
          <p key={group.section ?? ''} className="wrap-anywhere">
            {group.section ? `${group.section}: ${group.names.join(', ')}` : group.names.join(', ')}
          </p>
        ))}
      </div>
      <p>{translate('invite-check-warning')}</p>
      <div role="alert" className="empty:hidden">
        {failed && <Alert variant="error">{translate('invite-send-failed')}</Alert>}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button className="h-auto min-h-11 py-2 whitespace-normal" disabled={pending} onClick={onSend}>
          {translate('invite-send', { count: chosen.length })}
        </Button>
        <Button variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" disabled={pending} onClick={onBack}>
          {translate('invite-back')}
        </Button>
      </div>
    </Section>
  )
}
