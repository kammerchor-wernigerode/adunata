import { cn } from 'cn'
import type { AskedMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { MemberRow } from '@/participation/invite/MemberRow'

const heightOfLowestRowInRem = 2.75
const roundingInPixels = 2

type AskedChoiceProps = { members: AskedMember[]; ticked: number[]; disabled: boolean; onTick: (memberId: number, ticked: boolean) => void }

export function AskedChoice({ members, ticked, disabled, onTick }: AskedChoiceProps) {
  const translate = useTranslate()
  const short = members.length <= 2
  return (
    <ul ref={short ? keepRowsWithoutRoom : undefined} className={cn('-mx-5 divide-y divide-border overflow-y-auto px-5 **:data-[slot=checkbox]:scroll-my-3', !short && 'min-h-32')}>
      {members.map(({ memberId, firstName, lastName, declineCount }) => (
        <MemberRow
          key={memberId}
          member={{ id: memberId, firstName, lastName }}
          note={declineCount > 0 && translate('asked-declines', { count: declineCount })}
          ticked={ticked.includes(memberId)}
          disabled={disabled}
          onTick={(on) => onTick(memberId, on)}
        />
      ))}
    </ul>
  )
}

function keepRowsWithoutRoom(list: HTMLUListElement | null) {
  const dialog = list?.parentElement
  const alert = dialog?.querySelector('[role="alert"]')
  if (!list || !dialog || !alert) return undefined
  let lastMessage: Element | null = null
  const fit = () => {
    const wasWhole = list.style.flexShrink === '0'
    const isWhole = roomForList(list, dialog) < heightOfLowestRow() + (wasWhole ? roundingInPixels : 0)
    if (isWhole !== wasWhole) list.style.flexShrink = isWhole ? '0' : ''
    const message = alert.firstElementChild
    keepInView(list, dialog, { message, appeared: message !== lastMessage, roomChanged: isWhole !== wasWhole })
    lastMessage = message
  }
  dialog.style.scrollbarGutter = 'stable'
  const sizes = new ResizeObserver(fit)
  for (const part of [dialog, ...dialog.children]) if (part !== list) sizes.observe(part)
  const messages = new MutationObserver(() => {
    if (alert.firstElementChild) sizes.observe(alert.firstElementChild)
  })
  messages.observe(alert, { childList: true })
  fit()
  return () => {
    sizes.disconnect()
    messages.disconnect()
    dialog.style.scrollbarGutter = ''
  }
}

function roomForList(list: HTMLElement, dialog: HTMLElement): number {
  const borders = dialog.offsetHeight - dialog.clientHeight
  const heightOfRest = dialog.scrollHeight - list.offsetHeight
  return parseFloat(getComputedStyle(dialog).maxHeight) - borders - heightOfRest
}

function heightOfLowestRow(): number {
  return heightOfLowestRowInRem * parseFloat(getComputedStyle(document.documentElement).fontSize)
}

type Change = { message: Element | null; appeared: boolean; roomChanged: boolean }

function keepInView(list: HTMLElement, dialog: HTMLElement, { message, appeared, roomChanged }: Change) {
  const focusedInList = list.querySelector(':focus')
  if (focusedInList) focusedInList.scrollIntoView({ block: 'nearest' })
  else if (message && appeared) message.scrollIntoView({ block: 'start' })
  else if (dialog.querySelector(':focus-visible')) dialog.scrollTop = dialog.scrollHeight
  else if (message && roomChanged) message.scrollIntoView({ block: 'start' })
}
