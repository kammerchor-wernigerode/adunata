import { createContext, useContext } from 'react'
import type { Locale, MessageArgs } from './bundle'

export type Message = { id: string; args?: MessageArgs }

export type Translate = (id: string, args?: MessageArgs) => string

export type Localization = {
  locale: Locale
  chosenLocale: Locale
  localeFailed: boolean
  translate: Translate
  setLocale: (locale: Locale) => void
}

export const LocalizationContext = createContext<Localization>({
  locale: 'en',
  chosenLocale: 'en',
  localeFailed: false,
  translate: (id) => id,
  setLocale: () => {},
})

export function useTranslate(): Translate {
  return useContext(LocalizationContext).translate
}

export function useLocale(): Pick<Localization, 'locale' | 'chosenLocale' | 'localeFailed' | 'setLocale'> {
  const { locale, chosenLocale, localeFailed, setLocale } = useContext(LocalizationContext)
  return { locale, chosenLocale, localeFailed, setLocale }
}
