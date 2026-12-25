import type { ReactNode } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { useTranslate } from '@/l10n/translate'
import { Lock } from './Lock'

type Control = { id: string; 'aria-invalid': true | undefined; 'aria-describedby': string | undefined }

export type FieldState = { id: string; locked: boolean; error: string | undefined }

type SettingFieldProps = FieldState & {
  label: string
  defaultHint?: ReactNode
  hint?: string
  describedBy?: string
  children: (control: Control) => ReactNode
}

export function SettingField({ id, locked, error, label, defaultHint, hint, describedBy, children }: SettingFieldProps) {
  const translate = useTranslate()
  const shownDefault = locked ? undefined : defaultHint
  const descriptions = [describedBy, locked && !error && `${id}-locked`, (shownDefault || hint) && `${id}-hint`, error && `${id}-error`]
  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex min-h-6 items-center">
        <FieldLabel htmlFor={id} className="min-w-0 wrap-anywhere hyphens-auto">
          {label}
        </FieldLabel>
        {locked && (
          <>
            <Lock id={`${id}-lock`} name={label} explanation={translate('settings-locked')} describedBy={error && `${id}-error`} />
            <span id={`${id}-locked`} hidden>
              {translate('settings-locked')}
            </span>
          </>
        )}
      </div>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': descriptions.filter(Boolean).join(' ') || undefined })}
      {(shownDefault || hint) && (
        <FieldDescription id={`${id}-hint`}>
          {shownDefault} {shownDefault && hint && <br />}
          {hint}
        </FieldDescription>
      )}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  )
}
