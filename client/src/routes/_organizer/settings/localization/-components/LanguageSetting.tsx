import type { UseFormReturn } from 'react-hook-form'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useTranslate } from '@/l10n/translate'
import { SettingField, type FieldState } from '../../-components/SettingField'
import type { SettingsValues } from '../../-components/settingValues'

export function LanguageSetting({ defaultLanguage, form, ...field }: FieldState & { defaultLanguage: string; form: UseFormReturn<SettingsValues> }) {
  const translate = useTranslate()
  const language = translate(`language-name-${defaultLanguage}`)
  const [before, after] = translate('settings-default', { value: language }).split(language)
  return (
    <SettingField
      {...field}
      label={translate('settings-default-language')}
      hint={translate('settings-default-language-hint')}
      defaultHint={
        <>
          {before}
          <span lang={defaultLanguage}>{language}</span>
          {after}
        </>
      }
    >
      {(control) => (
        <NativeSelect {...control} disabled={field.locked} {...form.register('defaultLanguage')}>
          <NativeSelectOption value="">{translate('settings-default-value')}</NativeSelectOption>
          <NativeSelectOption value="de" lang="de">
            {translate('language-name-de')}
          </NativeSelectOption>
          <NativeSelectOption value="en" lang="en">
            {translate('language-name-en')}
          </NativeSelectOption>
        </NativeSelect>
      )}
    </SettingField>
  )
}
