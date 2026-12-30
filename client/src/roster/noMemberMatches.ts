import type { Translate } from '@/l10n/translate'

export function noMemberMatches(translate: Translate, search: string, filtered: boolean): string {
  const term = search.trim()
  if (term && filtered) return translate('members-empty-both', { term })
  if (term) return translate('members-empty-search', { term })
  return translate('members-empty-filter')
}
