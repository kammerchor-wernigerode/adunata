import type { ErrorCode, FieldError, Setting } from '@/api/generated/model'
import { holdsInvisibleCharacter } from '@/lib/invisibleCharacter'

export const settingKeys = {
  ensembleName: 'ensemble.name',
  contactMail: 'contact.mail',
  privacyUrl: 'legal.privacy-url',
  imprintUrl: 'legal.imprint-url',
  defaultLanguage: 'localization.default-language',
  commentDays: 'retention.comment-days',
  responseDays: 'retention.response-days',
} as const

export type SettingName = keyof typeof settingKeys

export type PeriodName = 'commentDays' | 'responseDays'

export type SettingsValues = Record<SettingName, string> & Record<`${PeriodName}Never`, boolean>

const settingNames = Object.keys(settingKeys) as SettingName[]
const never = 'never'
const controlCharacter = /\p{Cc}/u
const longestName = 60
const longestAddress = 2000
const longestPeriod = 4_294_967_295

export function settingOf(settings: Setting[], key: string): Setting | undefined {
  return settings.find((setting) => setting.key === key)
}

export function nameOf(key: string): SettingName | undefined {
  return settingNames.find((name) => settingKeys[name] === key)
}

export function isPeriod(name: SettingName): name is PeriodName {
  return name === 'commentDays' || name === 'responseDays'
}

export function periodsToConfirm(errors: FieldError[]): PeriodName[] {
  return errors
    .filter(({ code }) => code === 'unconfirmed')
    .map(({ field }) => nameOf(field))
    .filter((name) => name !== undefined)
    .filter(isPeriod)
}

export function valuesOf(settings: Setting[]): SettingsValues {
  const text = (name: SettingName) => {
    const setting = settingOf(settings, settingKeys[name])
    return setting === undefined || setting.source === 'default' ? '' : (setting.value ?? '')
  }
  const days = (name: PeriodName) => (text(name) === never ? '' : text(name))
  return {
    ensembleName: text('ensembleName'),
    contactMail: text('contactMail'),
    privacyUrl: text('privacyUrl'),
    imprintUrl: text('imprintUrl'),
    defaultLanguage: text('defaultLanguage'),
    commentDays: days('commentDays'),
    commentDaysNever: text('commentDays') === never,
    responseDays: days('responseDays'),
    responseDaysNever: text('responseDays') === never,
  }
}

export function enteredValue(values: SettingsValues, name: SettingName): string {
  return isPeriod(name) && values[`${name}Never`] ? never : values[name].trim()
}

export function changedSettings(values: SettingsValues, settings: Setting[]): SettingName[] {
  const shown = valuesOf(settings)
  return settingNames.filter((name) => enteredValue(values, name) !== enteredValue(shown, name))
}

export function problemOf(name: SettingName, value: string): ErrorCode | undefined {
  if (value === '') return undefined
  if (Array.from(value).length > longestOf(name)) return 'tooLong'
  return isAccepted(name, value) ? undefined : 'invalid'
}

function longestOf(name: SettingName): number {
  if (name === 'ensembleName') return longestName
  return name === 'privacyUrl' || name === 'imprintUrl' ? longestAddress : Infinity
}

function isAccepted(name: SettingName, value: string): boolean {
  switch (name) {
    case 'ensembleName':
      return !controlCharacter.test(value)
    case 'contactMail':
      return /^[!-?A-~]+@[^@]+$/.test(value) && !holdsInvisibleCharacter(value)
    case 'privacyUrl':
    case 'imprintUrl':
      return /^https?:\/\/[^\s/?#]/i.test(value) && !controlCharacter.test(value) && isAddress(value)
    case 'commentDays':
    case 'responseDays':
      return value === never || (/^\d{1,10}$/.test(value) && Number(value) <= longestPeriod)
    default:
      return true
  }
}

function isAddress(value: string): boolean {
  try {
    return new URL(value).href !== ''
  } catch {
    return false
  }
}

export function shortensPeriod(name: PeriodName, value: string, settings: Setting[]): boolean {
  const setting = settingOf(settings, settingKeys[name])
  return daysOf(value || setting?.default) < daysOf(setting?.value)
}

function daysOf(period: string | null | undefined): number {
  return period === never ? Infinity : Number(period)
}
