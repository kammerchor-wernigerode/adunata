import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { finished } from '@/lib/succeeded'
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

function catalogOptions(locale: Locale) {
  return queryOptions({
    queryKey: ['catalog', locale],
    queryFn: () => fetchCatalog(locale),
    staleTime: Infinity,
    retry: 3,
    networkMode: 'online',
  })
}

export function LocalizationProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [locale, setShownLocale] = useState<Locale>(() => readStoredLocale() ?? negotiateLocale(navigator.languages))
  const [chosenLocale, setChosenLocale] = useState(locale)
  const [localeFailed, setLocaleFailed] = useState(false)
  const lastChoice = useRef(locale)
  const catalog = useQuery(catalogOptions(locale))
  const fallback = useQuery(catalogOptions(fallbackLocale))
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

  async function setLocale(next: Locale) {
    lastChoice.current = next
    setChosenLocale(next)
    setLocaleFailed(false)
    const loaded = await finished(() => queryClient.query(catalogOptions(next)))
    if (lastChoice.current !== next) return
    if (loaded) {
      storeLocale(next)
      setShownLocale(next)
    } else {
      setChosenLocale(locale)
      setLocaleFailed(true)
    }
  }

  if (catalog.isError || fallback.isError) return <CatalogUnavailable />
  if (!bundles) return null
  const value: Localization = {
    locale,
    chosenLocale,
    localeFailed,
    translate: (id, args) => formatMessage(bundles, id, args),
    setLocale: (next) => void setLocale(next),
  }
  return <LocalizationContext.Provider value={value}>{children}</LocalizationContext.Provider>
}
