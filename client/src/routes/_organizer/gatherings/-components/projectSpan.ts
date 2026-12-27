import type { Project } from '@/api/generated/model'
import { formatSpan } from '@/l10n/dates'
import type { Translate } from '@/l10n/translate'

export function projectSpan({ firstDay, lastDay }: Project, locale: string, translate: Translate): string {
  return firstDay && lastDay ? formatSpan(firstDay, lastDay, locale) : translate('project-no-gatherings')
}
