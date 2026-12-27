import type { Setting } from '@/api/generated/model'
import { settingKeys, settingOf } from './settingValues'

export type ChangeableTable = {
  to: '/settings/ensemble' | '/settings/contact' | '/settings/legal' | '/settings/localization' | '/settings/retention'
  title: string
  rows: Record<string, string>
}

export const changeableTables = {
  ensemble: { to: '/settings/ensemble', title: 'settings-table-ensemble', rows: { 'ensemble.name': 'settings-ensemble-name' } },
  contact: { to: '/settings/contact', title: 'settings-table-contact', rows: { 'contact.mail': 'settings-contact-mail' } },
  legal: {
    to: '/settings/legal',
    title: 'settings-table-legal',
    rows: { 'legal.privacy-url': 'settings-privacy-url', 'legal.imprint-url': 'settings-imprint-url' },
  },
  localization: {
    to: '/settings/localization',
    title: 'settings-table-localization',
    rows: { 'localization.default-language': 'settings-default-language', 'localization.time-zone': 'settings-time-zone' },
  },
  retention: {
    to: '/settings/retention',
    title: 'settings-table-retention',
    rows: { 'retention.comment-days': 'settings-delete-comments', 'retention.response-days': 'settings-delete-responses' },
  },
} as const satisfies Record<string, ChangeableTable>

export const serverTables = {
  http: { title: 'settings-table-http', rows: { 'http.public-url': 'settings-public-url' } },
  mail: { title: 'settings-table-mail', rows: { 'mail.sender': 'settings-mail-sender', 'mail.retry-hours': 'settings-mail-retry-hours' } },
  smtp: {
    title: 'settings-table-smtp',
    rows: {
      'smtp.host': 'settings-smtp-host',
      'smtp.port': 'settings-smtp-port',
      'smtp.encryption': 'settings-smtp-encryption',
      'smtp.username': 'settings-smtp-username',
    },
  },
}

const changeableKeys = new Set<string>(Object.values(settingKeys))

export function isLocked(settings: Setting[], key: string): boolean {
  return !changeableKeys.has(key) || settingOf(settings, key)?.source === 'operator'
}

export function isTableLocked(settings: Setting[], table: ChangeableTable): boolean {
  return Object.keys(table.rows).every((key) => isLocked(settings, key))
}
