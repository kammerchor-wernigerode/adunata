import type { SignOut } from '@/app/useSignOut'
import { useLocale, useTranslate } from '@/l10n/translate'

export function useAccountFailure({ failure }: SignOut): string {
  const translate = useTranslate()
  const { localeFailed } = useLocale()
  const texts = new Set<string>()
  if (failure) texts.add(translate(failure.id, failure.args))
  if (localeFailed) texts.add(translate('error-unexpected'))
  return [...texts].join(' ')
}
