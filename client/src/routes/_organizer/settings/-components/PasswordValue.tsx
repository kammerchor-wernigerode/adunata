import { useTranslate } from '@/l10n/translate'

export function PasswordValue({ isSet }: { isSet: boolean }) {
  const translate = useTranslate()
  if (!isSet) return <span className="text-muted-foreground">{translate('settings-not-set')}</span>
  return (
    <>
      <span aria-hidden="true" className="align-top text-[1.375rem] leading-6">
        ••••••••
      </span>
      <span className="sr-only">{translate('settings-password-set')}</span>
    </>
  )
}
