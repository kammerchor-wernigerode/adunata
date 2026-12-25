import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { SettingField, type FieldState } from '../../-components/SettingField'
import type { PeriodName, SettingsValues } from '../../-components/settingValues'

type PeriodFieldProps = FieldState & {
  name: PeriodName
  label: string
  neverLabel: string
  neverHint?: string
  defaultDays: number
  describedBy: string
  form: UseFormReturn<SettingsValues>
}

export function PeriodField({ name, neverLabel, neverHint, defaultDays, form, ...field }: PeriodFieldProps) {
  const { id, locked, error } = field
  const translate = useTranslate()
  const never = useWatch({ control: form.control, name: `${name}Never` })
  const neverDescriptions = [locked && !error && `${id}-locked`, neverHint && `${id}-never-hint`, error && (locked || never) && `${id}-error`]
  return (
    <div className="flex flex-col gap-3">
      <SettingField {...field} defaultHint={translate('settings-default-days', { days: defaultDays })}>
        {(control) => (
          <Input {...control} className="max-w-number" readOnly={locked} disabled={never} inputMode="numeric" autoComplete="off" {...form.register(name)} />
        )}
      </SettingField>
      <Field orientation="horizontal">
        <Controller
          control={form.control}
          name={`${name}Never`}
          render={({ field: { ref, value, onChange } }) => (
            <Checkbox
              ref={ref}
              id={`${id}Never`}
              disabled={locked}
              checked={value}
              aria-invalid={never && error ? true : undefined}
              aria-describedby={neverDescriptions.filter(Boolean).join(' ') || undefined}
              onCheckedChange={(checked) => {
                onChange(checked === true)
                form.clearErrors(name)
              }}
            />
          )}
        />
        <FieldContent>
          <FieldLabel htmlFor={`${id}Never`}>{neverLabel}</FieldLabel>
          {neverHint && <FieldDescription id={`${id}-never-hint`}>{neverHint}</FieldDescription>}
        </FieldContent>
      </Field>
    </div>
  )
}
