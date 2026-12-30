import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { ReactNode } from 'react'
import { createBundle, formatMessage, type Locale } from './bundle'
import { LocalizationContext, type Localization } from './translate'

function localizationIn(locale: Locale): Localization {
  const catalog = createBundle(locale, readFileSync(path.join(import.meta.dirname, `../../../server/locales/${locale}.ftl`), 'utf8'))
  return { locale, chosenLocale: locale, localeFailed: false, translate: (id, args) => formatMessage([catalog], id, args), setLocale: () => {} }
}

const localizations = { en: localizationIn('en'), de: localizationIn('de') }

/** Provides the catalog of a language, English by default, to components under test without fetching it. */
export function TestLocalization({ locale = 'en', children }: { locale?: Locale; children: ReactNode }) {
  return <LocalizationContext.Provider value={localizations[locale]}>{children}</LocalizationContext.Provider>
}
