import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { SettingField } from './SettingField'
import type { PeriodName, SettingsValues } from './settingValues'

type PeriodFieldProps = {
  id: string
  name: PeriodName
  label: string
  neverLabel: string
  defaultDays: number
  locked: boolean
  error: string | undefined
  form: UseFormReturn<SettingsValues>
}

export function PeriodField({ id, name, label, neverLabel, defaultDays, locked, error, form }: PeriodFieldProps) {
  const translate = useTranslate()
  const never = useWatch({ control: form.control, name: `${name}Never` })
  return (
    <>
      <SettingField id={id} label={label} locked={locked} hint={translate('settings-default-days', { days: defaultDays })} error={error}>
        {(control) => <Input {...control} className="max-w-number" disabled={locked || never} inputMode="numeric" autoComplete="off" {...form.register(name)} />}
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
              aria-describedby={locked ? `${id}-locked` : error && `${id}-error`}
              onCheckedChange={(checked) => onChange(checked === true)}
            />
          )}
        />
        <FieldLabel htmlFor={`${id}Never`}>{neverLabel}</FieldLabel>
      </Field>
    </>
  )
}
