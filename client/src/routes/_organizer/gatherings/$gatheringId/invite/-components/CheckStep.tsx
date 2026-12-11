import type { Gathering, Member, Section as SectionModel } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { namesPerSection } from './choice'

type CheckStepProps = {
  gathering: Gathering
  chosen: Member[]
  everyone: boolean
  sections: SectionModel[]
  pending: boolean
  failed: boolean
  onSend: () => void
  onBack: () => void
}

/** The step "Check", which names the count and the chosen members per section before anything is sent. */
export function CheckStep({ gathering, chosen, everyone, sections, pending, failed, onSend, onBack }: CheckStepProps) {
  const translate = useTranslate()
  return (
    <Section className="flex flex-col gap-4">
      <p>{translate('invite-check-count', { count: chosen.length, title: gathering.title })}</p>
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
