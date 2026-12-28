import { useLegalLinks } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

export function LegalFooter({ width }: { width: string }) {
  const translate = useTranslate()
  const links = useLegalLinks().data?.data
  const entries = [
    { id: 'privacy', url: links?.privacyUrl, label: translate('privacy-notice') },
    { id: 'imprint', url: links?.imprintUrl, label: translate('imprint') },
  ].filter((entry): entry is { id: string; url: string; label: string } => Boolean(entry.url))
  if (entries.length === 0) return null
  return (
    <footer className={cn('mx-auto w-full px-4', width)}>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4 pb-[max(1rem,var(--safe-bottom))] text-sm">
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={entry.url}>
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </footer>
  )
}
