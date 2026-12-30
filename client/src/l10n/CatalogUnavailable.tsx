import { Button } from '@/components/ui/button'

const notices = [
  { lang: 'de', text: 'Adunata kann seine Texte gerade nicht laden. Bitte lade die Seite neu.', button: 'Neu laden' },
  { lang: 'en', text: 'Adunata cannot load its texts right now. Please reload the page.', button: 'Reload' },
]

/** Without a catalog no text can be translated, so this notice is the only text written into the client. */
export function CatalogUnavailable() {
  return (
    <main className="flex flex-col gap-6 p-6">
      {notices.map(({ lang, text, button }) => (
        <div key={lang} lang={lang}>
          <p role="alert">{text}</p>
          <Button className="mt-2" onClick={() => window.location.reload()}>
            {button}
          </Button>
        </div>
      ))}
    </main>
  )
}
