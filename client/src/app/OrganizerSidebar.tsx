import { useLayoutEffect, useRef } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { AccountMenu } from '@/app/AccountMenu'
import { EnsembleName } from '@/app/EnsembleName'
import { OrganizerNavigation } from '@/app/OrganizerNavigation'
import type { SignOut } from '@/app/useSignOut'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from '@/components/ui/sidebar'

type OrganizerSidebarProps = { signOut: SignOut; awayFromEdge: boolean }

export function OrganizerSidebar({ signOut, awayFromEdge }: OrganizerSidebarProps) {
  const organizer = useOrganizer()
  const sidebar = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const element = sidebar.current
    return () => {
      if (element?.contains(document.activeElement)) queueMicrotask(focusMenuButton)
    }
  }, [])

  return (
    <Sidebar ref={sidebar} className={awayFromEdge ? 'border-l' : undefined}>
      <SidebarHeader>
        <EnsembleName />
      </SidebarHeader>
      <SidebarContent>
        <OrganizerNavigation />
      </SidebarContent>
      {organizer && (
        <SidebarFooter>
          <AccountMenu organizer={organizer} signOut={signOut} />
        </SidebarFooter>
      )}
    </Sidebar>
  )
}

function focusMenuButton() {
  document.querySelector<HTMLElement>('[data-slot=sheet-trigger]')?.focus()
}
