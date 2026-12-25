import type { UseFormReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { LockedText } from './LockedText'
import { SettingField, type FieldState } from './SettingField'
import type { SettingsValues } from './settingValues'

type TextSettingProps = FieldState & {
  name: 'ensembleName' | 'contactMail' | 'privacyUrl' | 'imprintUrl'
  type?: 'text' | 'email' | 'url'
  label: string
  hint?: string
  form: UseFormReturn<SettingsValues>
}

export function TextSetting({ name, type = 'text', form, ...field }: TextSettingProps) {
  return (
    <SettingField {...field}>
      {(control) =>
        field.locked ? <LockedText {...control} {...form.register(name)} /> : <Input {...control} type={type} autoComplete="off" {...form.register(name)} />
      }
    </SettingField>
  )
}
