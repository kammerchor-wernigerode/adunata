import { useLocale, useTranslate } from './translate'

export function LanguageFailure() {
  const translate = useTranslate()
  const { localeFailed } = useLocale()
  return (
    <p role="alert" className="basis-full text-right empty:sr-only">
      {localeFailed ? translate('error-unexpected') : ''}
    </p>
  )
}
