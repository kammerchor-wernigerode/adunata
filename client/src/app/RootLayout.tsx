import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

export function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname })
  const shownPathname = useRef(pathname)

  useEffect(() => {
    if (shownPathname.current === pathname) return
    const firstPage = shownPathname.current === undefined
    shownPathname.current = pathname
    const main = document.querySelector('main')
    if (!firstPage) (main?.querySelector<HTMLElement>('[data-arrival-focus]') ?? main?.querySelector<HTMLElement>('h1'))?.focus()
  }, [pathname])

  return <Outlet />
}
