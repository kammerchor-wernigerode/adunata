// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { chooseOption } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { readStoredLocale } from './bundle'
import { LanguageSwitcher } from './LanguageSwitcher'
import { LocalizationProvider } from './LocalizationProvider'

const server = setupApiServer(
  http.get('*/api/catalogs/:locale', ({ params }) =>
    HttpResponse.text(readFileSync(path.join(import.meta.dirname, `../../../server/locales/${String(params.locale)}.ftl`), 'utf8')),
  ),
)

beforeEach(() => localStorage.clear())

function preferLanguages(languages: string[]) {
  Object.defineProperty(navigator, 'languages', { value: languages, configurable: true })
}

function openClient(queryClient = new QueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider>
        <LanguageSwitcher />
      </LocalizationProvider>
    </QueryClientProvider>,
  )
}

describe('language of the client', () => {
  it('shows a notice when the catalogs cannot be loaded', async () => {
    server.use(http.get('*/api/catalogs/:locale', () => new HttpResponse(null, { status: 503 })))
    preferLanguages(['de-DE'])
    openClient(new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText(/cannot load its texts/)).toBeTruthy()
  })

  it('loads the catalogs again after one failure', async () => {
    preferLanguages(['en'])
    server.use(http.get('*/api/catalogs/en', () => new HttpResponse(null, { status: 502 }), { once: true }))
    const queryClient = createQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 } })
    openClient(queryClient)
    expect(await screen.findByLabelText('Language')).toBeTruthy()
  })

  it('shows German text in a browser that prefers German', async () => {
    preferLanguages(['de-DE', 'en'])
    openClient()
    const switcher = await screen.findByLabelText('Sprache')
    expect(switcher.getAttribute('data-size')).toBe('default')
    expect(document.documentElement.lang).toBe('de')
  })

  it('shows English text in a browser that prefers only French', async () => {
    preferLanguages(['fr-FR'])
    openClient()
    expect(await screen.findByLabelText('Language')).toBeTruthy()
  })

  it('keeps the page in its language until the texts of the chosen one have loaded', async () => {
    preferLanguages(['en'])
    const german = heldRequest('*/api/catalogs/de')
    server.use(german.handler)
    openClient()
    const switcher = await screen.findByLabelText('Language')
    await chooseOption(switcher, 'Deutsch')
    await german.asked()
    expect(screen.getByLabelText('Language')).toBe(switcher)
    expect(document.documentElement.lang).toBe('en')
    german.answer(HttpResponse.text(readFileSync(path.join(import.meta.dirname, '../../../server/locales/de.ftl'), 'utf8')))
    expect(await screen.findByLabelText('Sprache')).toBe(switcher)
    expect(document.documentElement.lang).toBe('de')
  })

  it('takes back a chosen language whose texts have not loaded', async () => {
    preferLanguages(['en'])
    const german = heldRequest('*/api/catalogs/de')
    server.use(german.handler)
    openClient()
    const switcher = await screen.findByLabelText('Language')
    await chooseOption(switcher, 'Deutsch')
    await german.asked()
    expect(switcher.textContent).toBe('Deutsch')
    await chooseOption(switcher, 'English')
    expect(switcher.textContent).toBe('English')
    expect(readStoredLocale()).toBe('en')
  })

  it('keeps a switched language after a reload', async () => {
    preferLanguages(['de-DE'])
    const first = openClient()
    await chooseOption(await screen.findByLabelText('Sprache'), 'English')
    expect(await screen.findByLabelText('Language')).toBeTruthy()
    first.unmount()

    openClient()
    expect(await screen.findByLabelText('Language')).toBeTruthy()
  })
})
