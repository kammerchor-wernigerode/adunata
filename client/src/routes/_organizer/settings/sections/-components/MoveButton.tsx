import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Direction } from '@/api/generated/model'
import { ActionStatus } from '@/components/ActionStatus'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { ActionSign } from '@/hooks/useActionSign'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

const directions = {
  up: { text: 'sections-move-up', Arrow: ArrowUp, className: 'col-start-2 @columns/list:col-start-3' },
  down: { text: 'sections-move-down', Arrow: ArrowDown, className: 'col-start-3 @columns/list:col-start-4' },
}

type MoveButtonProps = { id: string; direction: Direction; name: string; sign: ActionSign; atEnd: boolean; onPress: () => void }

export function MoveButton({ id, direction, name, sign, atEnd, onPress }: MoveButtonProps) {
  const translate = useTranslate()
  const { text, Arrow, className } = directions[direction]
  return (
    <div className={cn('row-span-2 row-start-1 @columns/list:row-span-1', className)}>
      <Button
        id={id}
        variant="ghost"
        size="icon"
        className={cn('text-muted-foreground', sign.disabled && 'opacity-40')}
        aria-label={translate(text, { name })}
        aria-disabled={sign.pressed || undefined}
        disabled={sign.disabled || (atEnd && !sign.pressed)}
        onClick={sign.pressed ? undefined : onPress}
      >
        {sign.spins ? <Spinner className="size-5" /> : <Arrow aria-hidden="true" />}
      </Button>
      <ActionStatus sign={sign} runningText="running-save" />
    </div>
  )
}
