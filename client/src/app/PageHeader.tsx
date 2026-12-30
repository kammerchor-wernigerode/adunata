import { Link } from '@tanstack/react-router'
import { useOrganizer } from '@/access/useOrganizer'
import { EnsembleName } from '@/app/EnsembleName'
import { LanguageFailure } from '@/l10n/LanguageFailure'
import { LanguageSwitcher } from '@/l10n/LanguageSwitcher'
import { useTranslate } from '@/l10n/translate'

export function PageHeader() {
  const translate = useTranslate()
  const organizer = useOrganizer()
  return (
    <header>
      <div className="mx-auto flex max-w-reading flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
        <EnsembleName className="basis-19 grow" />
        <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
          {organizer && <Link to="/gatherings">{translate('nav-to-gatherings')}</Link>}
          <LanguageSwitcher />
        </div>
        <LanguageFailure />
      </div>
    </header>
  )
}
