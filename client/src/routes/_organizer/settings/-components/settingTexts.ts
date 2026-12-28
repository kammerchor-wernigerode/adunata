import { formTexts, type Texts } from '@/lib/refusal'
import type { SettingName } from './settingValues'

const invalidTexts: Partial<Record<`${SettingName}.invalid`, string>> = {
  'contactMail.invalid': 'error-setting-mail',
  'privacyUrl.invalid': 'error-setting-url',
  'imprintUrl.invalid': 'error-setting-url',
  'commentDays.invalid': 'error-setting-days',
  'responseDays.invalid': 'error-setting-days',
}

export const settingTexts: Texts = { ...formTexts, ...invalidTexts }
