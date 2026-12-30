// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { violations } from '@/testing/app'
import { chooseOption } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { readStoredLocale } from './bundle'
import { LanguageFailure } from './LanguageFailure'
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
        <LanguageFailure />
      </LocalizationProvider>
    </QueryClientProvider>,
  )
}

function withoutDelay() {
  return new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
}

describe('language of the client', () => {
  it('shows a notice with a button in each language when the catalogs cannot be loaded', async () => {
    server.use(http.get('*/api/catalogs/:locale', () => new HttpResponse(null, { status: 503 })))
    preferLanguages(['de-DE'])
    const { container } = openClient(withoutDelay())
    expect((await screen.findAllByRole('alert')).map((notice) => [notice.closest('[lang]')?.getAttribute('lang'), notice.textContent])).toEqual([
      ['de', 'Adunata kann seine Texte gerade nicht laden. Bitte lade die Seite neu.'],
      ['en', 'Adunata cannot load its texts right now. Please reload the page.'],
    ])
    expect(screen.getAllByRole('button').map((button) => [button.closest('[lang]')?.getAttribute('lang'), button.textContent])).toEqual([
      ['de', 'Neu laden'],
      ['en', 'Reload'],
    ])
    expect(await violations(container)).toEqual([])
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
    await waitFor(() => expect(document.documentElement.lang).toBe('de'))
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
    await waitFor(() => expect(document.documentElement.lang).toBe('de'))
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

  it('goes back to the earlier language when the texts of the chosen one fail and asks again on the next choice', async () => {
    preferLanguages(['en'])
    let requests = 0
    let failing = true
    server.use(
      http.get('*/api/catalogs/de', () => {
        requests += 1
        return failing ? new HttpResponse(null, { status: 503 }) : undefined
      }),
    )
    openClient(withoutDelay())
    const switcher = await screen.findByLabelText('Language')
    await chooseOption(switcher, 'Deutsch')
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Adunata did not answer. Try again in a moment.'))
    expect(requests).toBe(4)
    expect(screen.getByLabelText('Language')).toBe(switcher)
    expect(switcher.textContent).toBe('English')
    expect(document.documentElement.lang).toBe('en')
    expect(readStoredLocale()).toBeNull()

    failing = false
    await chooseOption(switcher, 'Deutsch')
    expect(await screen.findByLabelText('Sprache')).toBe(switcher)
    expect(requests).toBe(5)
    expect(screen.getByRole('alert').textContent).toBe('')
    expect(readStoredLocale()).toBe('de')
  })

  it('shows the earlier language after a reload that follows a failed switch', async () => {
    preferLanguages(['de-DE'])
    localStorage.setItem('adunata.locale', 'en')
    server.use(http.get('*/api/catalogs/de', () => new HttpResponse(null, { status: 503 })))
    const first = openClient(withoutDelay())
    await chooseOption(await screen.findByLabelText('Language'), 'Deutsch')
    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toBe(''))
    first.unmount()
    server.resetHandlers()

    openClient()
    expect(await screen.findByLabelText('Language')).toBeTruthy()
  })

  it('ignores a late failure of a language the person has already left', async () => {
    preferLanguages(['en'])
    const german = heldRequest('*/api/catalogs/de')
    server.use(german.handler)
    const queryClient = withoutDelay()
    openClient(queryClient)
    const switcher = await screen.findByLabelText('Language')
    await chooseOption(switcher, 'Deutsch')
    await german.asked()
    await chooseOption(switcher, 'English')
    server.use(http.get('*/api/catalogs/de', () => new HttpResponse(null, { status: 503 })))
    german.answer(new HttpResponse(null, { status: 503 }))
    await waitFor(() => expect(queryClient.getQueryState(['catalog', 'de'])?.status).toBe('error'))
    expect(screen.getByRole('alert').textContent).toBe('')
    expect(switcher.textContent).toBe('English')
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
