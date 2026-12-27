import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { AccountMenu } from '@/app/AccountMenu'
import { LegalFooter } from '@/app/LegalFooter'
import { OrganizerNavigation } from '@/app/OrganizerNavigation'
import { useOrganizer } from '@/access/useOrganizer'
import { pageWidths, usePageWidth } from '@/hooks/usePageWidth'
import { useShownName } from '@/hooks/useShownName'
import { LanguageSwitcher } from '@/l10n/LanguageSwitcher'
import { cn } from '@/lib/utils'

/** Header, main area and footer around every page, all of the width the page states. The main area sits in the query container `page`, which spans the viewport, so that sections and lists follow the width of the screen without a screen breakpoint. Moves focus after each route change to the element the page marks with `data-arrival-focus`, otherwise to the main heading. */
export function RootLayout() {
  const name = useShownName()
  const organizer = useOrganizer()
  const pageWidth = usePageWidth()
  const width = pageWidths[pageWidth]
  const main = useRef<HTMLElement>(null)
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname })
  const shownPathname = useRef(pathname)

  useEffect(() => {
    if (shownPathname.current === pathname) return
    const firstPage = shownPathname.current === undefined
    shownPathname.current = pathname
    if (!firstPage) (main.current?.querySelector<HTMLElement>('[data-arrival-focus]') ?? main.current?.querySelector<HTMLElement>('h1'))?.focus()
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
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
      <div className="@container/page flex-1">
        <main ref={main} data-column={pageWidth === 'reading' ? 'narrow' : undefined} className={cn('mx-auto flex flex-col gap-4 px-4 pt-2 pb-12', width)}>
          <Outlet />
        </main>
      </div>
      <LegalFooter />
    </div>
  )
}
