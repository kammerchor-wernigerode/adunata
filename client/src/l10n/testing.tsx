import type { ReactNode } from 'react'
import { localizationIn } from './localizationIn'
import { LocalizationContext } from './translate'

const english = localizationIn('en')

/** Provides the English catalog to components under test without fetching it. */
export function EnglishLocalization({ children }: { children: ReactNode }) {
  return <LocalizationContext.Provider value={english}>{children}</LocalizationContext.Provider>
}
