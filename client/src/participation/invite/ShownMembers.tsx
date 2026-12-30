import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type ShownMembersProps<Id> = {
  tickable: Id[]
  isTicked: (id: Id) => boolean
  disabled?: boolean
  onTickAll: () => void
  onClearAll: () => void
  children: ReactNode
}

export function ShownMembers<Id>({ tickable, isTicked, disabled = false, onTickAll, onClearAll, children }: ShownMembersProps<Id>) {
  const translate = useTranslate()
  const tickedCount = tickable.filter(isTicked).length
  const allTicked = tickable.length > 0 && tickedCount === tickable.length
  return (
    <div className="-mt-2 border-t border-border">
      <div className="flex items-center gap-3">
        <Checkbox
          id="invite-all-shown"
          checked={allTicked || (tickedCount > 0 && 'indeterminate')}
          disabled={disabled || tickable.length === 0}
          onCheckedChange={(checked) => (checked === true ? onTickAll() : onClearAll())}
        />
        <label htmlFor="invite-all-shown" className="flex min-h-11 min-w-0 flex-1 items-center py-2 text-sm text-muted-foreground">
          {translate('invite-all-shown')}
        </label>
      </div>
      <ul className="divide-y divide-border border-t border-border">{children}</ul>
    </div>
  )
}
