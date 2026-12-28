import { getReadSettingsMockHandler } from '@/api/generated/api.msw'

export function instanceIn(timeZone: string) {
  return getReadSettingsMockHandler({ settings: [{ key: 'localization.time-zone', value: timeZone, source: 'operator' }], mailPasswordSet: false })
}
