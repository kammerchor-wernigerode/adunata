import { Link } from '@tanstack/react-router'
import { currentDestination, destinations } from '@/app/destinations'
import { useOpenedRoute } from '@/app/useOpenedRoute'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { useTranslate } from '@/l10n/translate'

export function OrganizerNavigation() {
  const translate = useTranslate()
  const opened = useOpenedRoute()
  const current = opened && currentDestination(opened.pathname)?.to
  return (
    <nav aria-label={translate('nav-label')}>
      <SidebarMenu>
        {destinations.map(({ to, text }) => (
          <SidebarMenuItem key={to}>
            <SidebarMenuButton asChild>
              <Link to={to} activeOptions={{ exact: true }} aria-current={to === current ? 'page' : undefined}>
                {translate(text)}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </nav>
  )
}
