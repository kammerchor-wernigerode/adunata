import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createBundle, formatMessage, type Locale } from './bundle'
import type { Localization } from './translate'

export function localizationIn(locale: Locale): Localization {
  const catalog = createBundle(locale, readFileSync(path.join(import.meta.dirname, `../../../server/locales/${locale}.ftl`), 'utf8'))
  return { locale, chosenLocale: locale, translate: (id, args) => formatMessage([catalog], id, args), setLocale: () => {} }
}
