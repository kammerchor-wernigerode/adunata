import type { ReactNode } from 'react'
import type { Member, Section as SectionModel } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { ActionState } from '@/hooks/actionStore'
import { type Message, useTranslate } from '@/l10n/translate'
import { namesPerSection } from './choice'
import { sendId } from './useInvitationSend'

type CheckStepProps = {
  count: string
  details?: ReactNode
  chosen: Member[]
  everyone?: boolean
  sections: SectionModel[]
  action: ActionState | undefined
  leaving: boolean
  failure?: Message
  onSend: () => void
  onBack: () => void
}

export function CheckStep({ count, details, chosen, everyone = false, sections, action, leaving, failure, onSend, onBack }: CheckStepProps) {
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
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
      <div className="flex flex-wrap gap-3">
        <ActionButton id={sendId} action={action} runningText="running-send" disabled={leaving} onClick={onSend}>
          {translate('invite-send', { count: chosen.length })}
        </ActionButton>
        <Button variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" disabled={leaving || action?.running} onClick={onBack}>
          {translate('invite-back')}
        </Button>
      </div>
    </Section>
  )
}
