import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  createBundle,
  fallbackLocale,
  formatMessage,
  negotiateLocale,
  readStoredLocale,
  storeLocale,
  type Locale,
} from './bundle'
import { CatalogUnavailable } from './CatalogUnavailable'
import { LocalizationContext, type Localization } from './translate'

async function fetchCatalog(locale: Locale) {
  const response = await fetch(`/api/catalogs/${locale}`)
  if (!response.ok) throw new Error(`Catalog ${locale} is unavailable`)
  return { locale, text: await response.text() }
}

function useCatalog(locale: Locale) {
  return useQuery({
    queryKey: ['catalog', locale],
    queryFn: () => fetchCatalog(locale),
    staleTime: Infinity,
    retry: 3,
    networkMode: 'online',
    placeholderData: keepPreviousData,
  })
}

export function LocalizationProvider({ children }: { children: ReactNode }) {
  const [chosenLocale, setChosenLocale] = useState<Locale>(() => readStoredLocale() ?? negotiateLocale(navigator.languages))
  const catalog = useCatalog(chosenLocale)
  const fallback = useCatalog(fallbackLocale)
  const locale = catalog.data?.locale ?? chosenLocale
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  const bundles = useMemo(
    () =>
      catalog.data && fallback.data
        ? [createBundle(catalog.data.locale, catalog.data.text), createBundle(fallbackLocale, fallback.data.text)]
        : null,
    [catalog.data, fallback.data],
  )

  if (catalog.isError || fallback.isError) return <CatalogUnavailable />
  if (!bundles) return null
  const value: Localization = {
    locale,
    chosenLocale,
    translate: (id, args) => formatMessage(bundles, id, args),
    setLocale: (next) => {
      storeLocale(next)
      setChosenLocale(next)
    },
  }
  return <LocalizationContext.Provider value={value}>{children}</LocalizationContext.Provider>
}
