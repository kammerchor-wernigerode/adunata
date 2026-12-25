import type { ErrorCode } from '@/api/generated/model'
import type { Translate } from '@/l10n/translate'
import type { SettingName } from './settingValues'

export function settingErrorMessage(translate: Translate, name: SettingName, code: ErrorCode): string {
  if (code === 'locked') return translate('error-setting-locked')
  if (code === 'tooLong') return translate('error-field-too-long')
  if (code !== 'invalid') return translate('error-unexpected')
  switch (name) {
    case 'contactMail':
      return translate('error-setting-mail')
    case 'privacyUrl':
    case 'imprintUrl':
      return translate('error-setting-url')
    case 'commentDays':
    case 'responseDays':
      return translate('error-setting-days')
    default:
      return translate('error-invalid')
  }
}
