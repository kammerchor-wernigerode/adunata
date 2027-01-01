import { useLayoutEffect } from 'react'
import { Button } from '@/components/ui/button'
import { endStartSign } from '@/lib/startSign'

const notices = [
  { lang: 'de', text: 'Die Texte lassen sich gerade nicht laden. Bitte lade die Seite neu.', button: 'Neu laden' },
  { lang: 'en', text: 'The texts cannot be loaded right now. Please reload the page.', button: 'Reload' },
]

/** Without a catalog no text can be translated, so this notice is written into the client, like the lines of the start in `index.html`. */
export function CatalogUnavailable() {
  useLayoutEffect(endStartSign, [])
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
