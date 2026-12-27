import { AccountMenu } from '@/app/AccountMenu'
import { OrganizerNavigation } from '@/app/OrganizerNavigation'
import { useOrganizer } from '@/access/useOrganizer'
import { useShownName } from '@/hooks/useShownName'
import { LanguageSwitcher } from '@/l10n/LanguageSwitcher'
import { cn } from '@/lib/utils'

export function PageHeader({ width }: { width: string }) {
  const name = useShownName()
  const organizer = useOrganizer()
  return (
    <header>
      <div className={cn('mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3', width)}>
        <span className={cn('min-w-0 font-heading text-lg font-(--font-weight-title) wrap-anywhere', organizer === null && 'basis-20 grow', name?.ofProduct && 'lowercase')}>{name?.text}</span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
          {organizer && <OrganizerNavigation />}
          {organizer && <AccountMenu organizer={organizer} />}
          {organizer === null && <LanguageSwitcher />}
        </div>
      </div>
    </header>
  )
}
