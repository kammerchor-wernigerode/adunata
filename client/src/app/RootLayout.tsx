import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { focusArrival } from '@/app/focusArrival'
import { useLoadingMessage } from '@/hooks/loadingAnnouncement'
import { useTranslate } from '@/l10n/translate'

export function RootLayout() {
  const translate = useTranslate()
  const loadingMessage = useLoadingMessage()
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname })
  const shownPathname = useRef(pathname)

  useEffect(() => {
    if (shownPathname.current === pathname) return
    const firstPage = shownPathname.current === undefined
    shownPathname.current = pathname
    if (!firstPage) focusArrival()
  }, [pathname])

  return (
    <>
      <div role="status" data-slot="loading-status" className="sr-only">
        {loadingMessage && translate(loadingMessage)}
      </div>
      <Outlet />
    </>
  )
}
