import { Link, useMatchRoute } from '@tanstack/react-router'
import { ChevronUpIcon } from 'lucide-react'
import { type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import type { SignedInOrganizer } from '@/api/generated/model'
import { accountMenuPlacement } from '@/app/accountMenuPlacement'
import { useAccountFailure } from '@/app/useAccountFailure'
import type { SignOut } from '@/app/useSignOut'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { isLocale, supportedLocales } from '@/l10n/bundle'
import { useLocale, useTranslate } from '@/l10n/translate'

type AccountMenuProps = { organizer: SignedInOrganizer; signOut: SignOut }

/** The signed-in organizer's menu with the own member entry, the language and sign-out. Names a failed sign-out above its trigger, so the message outlasts the menu. */
export function AccountMenu({ organizer, signOut }: AccountMenuProps) {
  const translate = useTranslate()
  const languageLabelId = useId()
  const { chosenLocale, setLocale } = useLocale()
  const failure = useAccountFailure(signOut)
  const matchRoute = useMatchRoute()
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<ReturnType<typeof accountMenuPlacement>>()
  const leavingPage = useRef(false)
  const pressedInMenu = useRef(false)
  const name = `${organizer.firstName} ${organizer.lastName}`
  const ownEntry = { to: '/members/$memberId', params: { memberId: String(organizer.id) } } as const

  function changeOpen(next: boolean) {
    pressedInMenu.current = false
    if (next && trigger.current) {
      trigger.current.scrollIntoView({ block: 'nearest' })
      setPlacement(accountMenuPlacement(trigger.current))
    }
    setOpen(next)
  }

  function ignoreClickOfOpeningTap(event: MouseEvent) {
    if (pressedInMenu.current || event.detail === 0) return
    event.preventDefault()
    event.stopPropagation()
  }

  useEffect(() => {
    if (!open) return undefined
    const place = () => trigger.current && setPlacement(accountMenuPlacement(trigger.current))
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  return (
    <div ref={setContainer}>
      <p role="alert" className="mb-2 empty:mb-0">{failure}</p>
      <DropdownMenu modal={false} open={open} onOpenChange={changeOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            id={signOut.triggerId}
            variant="outline"
            aria-label={translate('account-menu-label', { name })}
            className="h-auto min-h-11 w-full justify-between gap-1 px-3 py-1.5 text-left whitespace-normal"
          >
            <span className="min-w-0 hyphens-auto wrap-break-word">{name}</span>
            <ChevronUpIcon aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          container={container}
          aria-labelledby={signOut.triggerId}
          side="top"
          avoidCollisions={false}
          {...placement}
          className="overscroll-contain hyphens-auto wrap-break-word"
          onPointerDownCapture={() => (pressedInMenu.current = true)}
          onPointerUpCapture={(event) => !pressedInMenu.current && event.stopPropagation()}
          onClickCapture={ignoreClickOfOpeningTap}
          onCloseAutoFocus={(event) => {
            if (leavingPage.current) event.preventDefault()
            leavingPage.current = false
          }}
        >
          <DropdownMenuItem asChild onSelect={() => (leavingPage.current = !matchRoute(ownEntry))}>
            <Link {...ownEntry}>
              {translate('account-own-entry')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuLabel id={languageLabelId}>{translate('language-label')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup aria-labelledby={languageLabelId} value={chosenLocale} onValueChange={(value) => isLocale(value) && setLocale(value)}>
            {supportedLocales.map((language) => (
              <DropdownMenuRadioItem key={language} value={language} lang={language}>
                {translate(`language-name-${language}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={signOut.pending} onSelect={() => signOut.leave(() => (leavingPage.current = true))}>
            {translate('nav-sign-out')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
