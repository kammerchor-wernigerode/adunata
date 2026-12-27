import type { Translate } from '@/l10n/translate'

/** The notice after saving the line-up of a project: how many joined and are not notified yet, then how many were removed. */
export function lineUpNotice(translate: Translate, { joined, removed }: { joined: number; removed: number }): string {
  const saved = joined > 0 ? translate('line-up-saved-joined', { count: joined }) : translate('line-up-saved')
  return removed > 0 ? `${saved} ${translate('line-up-saved-removed', { count: removed })}` : saved
}
