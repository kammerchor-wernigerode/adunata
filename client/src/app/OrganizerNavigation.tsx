import { Link, useRouterState } from '@tanstack/react-router'
import { currentDestination, destinations } from '@/app/destinations'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { useTranslate } from '@/l10n/translate'

export function OrganizerNavigation() {
  const translate = useTranslate()
  const current = useRouterState({ select: (state) => currentDestination(state.location.pathname)?.to })
  return (
    <nav aria-label={translate('nav-label')}>
      <SidebarMenu>
        {destinations.map(({ to, text }) => (
          <SidebarMenuItem key={to}>
            <SidebarMenuButton asChild>
              <Link to={to} aria-current={to === current ? 'page' : undefined}>
                {translate(text)}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </nav>
  )
}
