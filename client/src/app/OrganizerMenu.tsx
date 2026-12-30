import { type ParsedLocation, type RouterEvents, useRouter } from '@tanstack/react-router'
import { MenuIcon, XIcon } from 'lucide-react'
import { type MouseEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { AccountMenu } from '@/app/AccountMenu'
import { focusArrival } from '@/app/focusArrival'
import { OrganizerNavigation } from '@/app/OrganizerNavigation'
import { useAccountFailure } from '@/app/useAccountFailure'
import type { SignOut } from '@/app/useSignOut'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { SidebarContent, SidebarFooter } from '@/components/ui/sidebar'
import { useTranslate } from '@/l10n/translate'

export function OrganizerMenu({ signOut }: { signOut: SignOut }) {
  const translate = useTranslate()
  const router = useRouter()
  const organizer = useOrganizer()
  const failure = useAccountFailure(signOut)
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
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
    let pageArriving = router.state.status === 'pending'
    function leaveFor({ pathChanged }: { pathChanged: boolean }) {
      if (pathChanged) changesPage.current = true
      setLeaving(true)
    }
    const unsubscribes = [
      router.subscribe('onBeforeNavigate', (change) => leavesEntry(change) && leaveFor(change)),
      router.subscribe('onResolved', (change) => {
        if (leavesEntry(change) || (pageArriving && change.hrefChanged)) leaveFor(change)
        pageArriving = false
      }),
      router.history.subscribe(({ action }) => ['BACK', 'FORWARD', 'GO'].includes(action.type) && setLeaving(true)),
    ]
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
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

  useLayoutEffect(() => {
    const button = trigger.current
    return () => {
      if (button && button === document.activeElement) queueMicrotask(focusCurrentDestination)
    }
  }, [])

  function closeAfterChoice(event: MouseEvent) {
    if (event.defaultPrevented && event.target instanceof Element && event.target.closest('a')) setLeaving(true)
  }

  function placeFocus(event: Event) {
    if (changesPage.current) {
      event.preventDefault()
      if (router.state.resolvedLocation?.pathname === router.state.location.pathname) focusArrival()
    } else {
      event.preventDefault()
      if (!focusCurrentDestination()) trigger.current?.focus({ preventScroll: true })
    }
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger asChild>
        <Button ref={trigger} variant="outline" className="px-3">
          <MenuIcon aria-hidden />
          {translate('nav-menu')}
        </Button>
      </SheetTrigger>
      {failure && !open && (
        <p role="alert" className="order-last basis-full">
          {failure}
        </p>
      )}
      <SheetContent ref={content} leaving={leaving} aria-describedby={undefined} onClick={closeAfterChoice} onCloseAutoFocus={placeFocus}>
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

function leavesEntry({ hrefChanged, pathChanged, fromLocation, toLocation }: RouterEvents['onBeforeNavigate' | 'onResolved']) {
  return hrefChanged && (pathChanged || !fromLocation || entryOf(fromLocation) !== entryOf(toLocation))
}

function entryOf({ state: { __TSR_index: entry } }: ParsedLocation) {
  return entry
}

function focusCurrentDestination() {
  const sidebar = document.querySelector('[data-slot=sidebar]')
  const destination = sidebar?.querySelector<HTMLElement>('[aria-current=page]') ?? sidebar?.querySelector<HTMLElement>('a')
  destination?.focus()
  return destination !== undefined && destination !== null
}
