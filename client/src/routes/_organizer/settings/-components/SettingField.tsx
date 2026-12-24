import type { ReactNode } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { useTranslate } from '@/l10n/translate'

type Control = { id: string; disabled: boolean; 'aria-invalid': true | undefined; 'aria-describedby': string | undefined }

type SettingFieldProps = {
  id: string
  label: string
  locked: boolean
  hint?: string
  error?: string
  children: (control: Control) => ReactNode
}

export function SettingField({ id, label, locked, hint, error, children }: SettingFieldProps) {
  const translate = useTranslate()
  const descriptions = locked ? [`${id}-locked`] : [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean)
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({ id, disabled: locked, 'aria-invalid': error ? true : undefined, 'aria-describedby': descriptions.join(' ') || undefined })}
      {locked && <FieldDescription id={`${id}-locked`}>{translate('settings-locked')}</FieldDescription>}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  )
}
