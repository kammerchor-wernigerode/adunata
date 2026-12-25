import type { Setting } from '@/api/generated/model'
import { useTranslate, type Translate } from '@/l10n/translate'
import { settingKeys } from './settingValues'

export function SettingValue({ setting }: { setting: Setting | undefined }) {
  const translate = useTranslate()
  if (!setting?.value) return <span className="text-muted-foreground">{translate('settings-not-set')}</span>
  return (
    <>
      <span lang={setting.key === settingKeys.defaultLanguage ? setting.value : undefined}>{inWords(translate, setting.key, setting.value)}</span>
      {setting.source === 'default' && (
        <>
          <span className="sr-only">, </span>
          <span className="ml-1.5 text-sm text-muted-foreground">{translate('settings-default-value')}</span>
        </>
      )}
    </>
  )
}

function inWords(translate: Translate, key: string, value: string): string {
  switch (key) {
    case settingKeys.defaultLanguage:
      return translate(`language-name-${value}`)
    case settingKeys.commentDays:
    case settingKeys.responseDays:
      return value === 'never' ? translate('settings-period-never') : translate('settings-period', { days: Number(value) })
    case 'smtp.encryption':
      return value === 'none' ? translate('settings-smtp-encryption-none') : value.toUpperCase()
    default:
      return value
  }
}
