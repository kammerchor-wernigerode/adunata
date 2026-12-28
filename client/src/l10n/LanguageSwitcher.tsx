import { useId } from 'react'
import { SelectField } from '@/components/SelectField'
import { Label } from '@/components/ui/label'
import { isLocale, supportedLocales } from './bundle'
import { useLocale, useTranslate } from './translate'

export function LanguageSwitcher() {
  const id = useId()
  const translate = useTranslate()
  const { chosenLocale, setLocale } = useLocale()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Label htmlFor={id}>{translate('language-label')}</Label>
      <SelectField
        id={id}
        label={translate('language-label')}
        value={chosenLocale}
        onChange={(chosen) => isLocale(chosen) && setLocale(chosen)}
        options={supportedLocales.map((language) => ({ value: language, label: translate(`language-name-${language}`), lang: language }))}
      />
    </div>
  )
}
