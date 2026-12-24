import { useId } from 'react'
import type { InstanceSettings } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { LockedText } from './LockedText'
import { settingOf } from './settingValues'

const labels = {
  'http.public-url': 'settings-public-url',
  'localization.time-zone': 'settings-time-zone',
  'mail.sender': 'settings-mail-sender',
  'mail.max-attempts': 'settings-mail-attempts',
  'smtp.host': 'settings-smtp-host',
  'smtp.port': 'settings-smtp-port',
  'smtp.encryption': 'settings-smtp-encryption',
  'smtp.username': 'settings-smtp-username',
}

const numbers = new Set(['mail.max-attempts', 'smtp.port'])

export function OperatorSettings({ settings, mailPasswordSet }: InstanceSettings) {
  const id = useId()
  const translate = useTranslate()
  return (
    <Section aria-labelledby={`${id}-title`}>
      <FieldGroup>
        <h2 id={`${id}-title`} className="font-heading text-lg">
          {translate('settings-operator-title')}
        </h2>
        {Object.entries(labels).map(([key, label]) => (
          <Field key={key}>
            <FieldLabel htmlFor={`${id}-${key}`}>{translate(label)}</FieldLabel>
            {numbers.has(key) ? (
              <Input id={`${id}-${key}`} className="max-w-number" disabled value={settingOf(settings, key)?.value ?? ''} />
            ) : (
              <LockedText id={`${id}-${key}`} value={settingOf(settings, key)?.value ?? ''} />
            )}
          </Field>
        ))}
        <p>{translate(mailPasswordSet ? 'settings-password-set' : 'settings-password-not-set')}</p>
      </FieldGroup>
    </Section>
  )
}
