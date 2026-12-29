import type { ComponentProps, MouseEvent, ReactNode } from 'react'
import { ActionLabel } from '@/components/ActionLabel'
import { ActionStatus } from '@/components/ActionStatus'
import { Button } from '@/components/ui/button'
import type { ActionState } from '@/hooks/actionStore'
import { useActionSign } from '@/hooks/useActionSign'
import { cn } from '@/lib/utils'

type ActionButtonProps = Omit<ComponentProps<typeof Button>, 'asChild'> & {
  id: string
  action: ActionState | undefined
  runningText: string
  icon?: ReactNode
}

const heights = new Map([
  ['sm', 'min-h-8 py-1'],
  ['lg', 'min-h-12 py-2'],
])

export function ActionButton({ id, action, runningText, icon, children, className, disabled = false, onClick, ...props }: ActionButtonProps) {
  const sign = useActionSign(id, action)
  const { 'aria-label': label, 'aria-labelledby': labelledBy, ...others } = props

  function press(event: MouseEvent<HTMLButtonElement>) {
    if (sign.pressed) event.preventDefault()
    else onClick?.(event)
  }

  return (
    <>
      <Button
        {...others}
        id={id}
        aria-label={sign.saysText ? undefined : label}
        aria-labelledby={sign.saysText ? undefined : labelledBy}
        aria-disabled={sign.pressed || undefined}
        disabled={sign.disabled || (disabled && !sign.pressed)}
        className={cn('h-auto max-w-full whitespace-normal', heights.get(props.size ?? '') ?? 'min-h-11 py-2', className)}
        onClick={press}
      >
        <ActionLabel sign={sign} runningText={runningText} icon={icon}>
          {children}
        </ActionLabel>
      </Button>
      <ActionStatus sign={sign} runningText={runningText} />
    </>
  )
}
