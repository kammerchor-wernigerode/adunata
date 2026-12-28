import { Controller, type UseFormReturn } from 'react-hook-form'
import { SelectField } from '@/components/SelectField'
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
        <Controller
          control={form.control}
          name="defaultLanguage"
          render={({ field: { ref, value, onChange } }) => (
            <SelectField
              {...control}
              ref={ref}
              label={translate('settings-default-language')}
              disabled={field.locked}
              value={value}
              onChange={onChange}
              options={[
                { value: '', label: translate('settings-default-value') },
                { value: 'de', label: translate('language-name-de'), lang: 'de' },
                { value: 'en', label: translate('language-name-en'), lang: 'en' },
              ]}
            />
          )}
        />
      )}
    </SettingField>
  )
}
