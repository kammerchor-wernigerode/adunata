import { useRouter } from '@tanstack/react-router'
import { MenuIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { AccountMenu } from '@/app/AccountMenu'
import { focusArrival } from '@/app/focusArrival'
import { OrganizerNavigation } from '@/app/OrganizerNavigation'
import type { SignOut } from '@/app/useSignOut'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { SidebarContent, SidebarFooter } from '@/components/ui/sidebar'
import { useTranslate } from '@/l10n/translate'

export function OrganizerMenu({ signOut }: { signOut: SignOut }) {
  const translate = useTranslate()
  const router = useRouter()
  const organizer = useOrganizer()
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const changesPage = useRef(false)

  function changeOpen(next: boolean) {
    if (next) {
      changesPage.current = false
      setOpen(true)
    }
    setLeaving(!next)
  }

  useEffect(() => {
    if (!open) return undefined
    return router.subscribe('onBeforeNavigate', ({ pathChanged }) => {
      if (pathChanged) changesPage.current = true
      setLeaving(true)
    })
  }, [open, router])

  useEffect(() => {
    if (!leaving) return undefined
    let superseded = false
    const animations = content.current?.getAnimations() ?? []
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!superseded) setOpen(false)
    })
    return () => {
      superseded = true
    }
  }, [leaving])

  function placeFocus(event: Event) {
    const sidebar = document.querySelector('[data-slot=sidebar]')
    if (changesPage.current) {
      event.preventDefault()
      if (router.state.resolvedLocation?.pathname === router.state.location.pathname) focusArrival()
    } else if (sidebar) {
      event.preventDefault()
      const destination = sidebar.querySelector<HTMLElement>('[aria-current=page]') ?? sidebar.querySelector<HTMLElement>('a')
      destination?.focus()
    }
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="px-3">
          <MenuIcon aria-hidden />
          {translate('nav-menu')}
        </Button>
      </SheetTrigger>
      <SheetContent ref={content} leaving={leaving} aria-describedby={undefined} onCloseAutoFocus={placeFocus}>
        <SheetTitle className="sr-only">{translate('nav-menu')}</SheetTitle>
        <SheetClose asChild>
          <Button variant="outline" className="mx-4 mb-2 self-start px-3">
            <XIcon aria-hidden />
            {translate('nav-close')}
          </Button>
        </SheetClose>
        <SidebarContent>
          <OrganizerNavigation />
        </SidebarContent>
        {organizer && (
          <SidebarFooter>
            <AccountMenu organizer={organizer} signOut={signOut} />
          </SidebarFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
