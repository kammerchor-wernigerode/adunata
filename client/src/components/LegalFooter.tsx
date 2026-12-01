import { useLegalLinks } from '@/api/generated/api'
import { pageWidths, usePageWidth } from '@/hooks/usePageWidth'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

export function LegalFooter() {
  const translate = useTranslate()
  const width = pageWidths[usePageWidth()]
  const links = useLegalLinks().data?.data
  const entries = [
    { url: links?.privacyUrl, label: translate('privacy-notice') },
    { url: links?.imprintUrl, label: translate('imprint') },
  ].filter((entry): entry is { url: string; label: string } => Boolean(entry.url))
  if (entries.length === 0) return null
  return (
    <footer className="border-t border-border">
      <ul className={cn('mx-auto flex flex-wrap gap-6 px-4 py-4 text-sm', width)}>
        {entries.map((entry) => (
          <li key={entry.url}>
            <a href={entry.url}>
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </footer>
  )
}
