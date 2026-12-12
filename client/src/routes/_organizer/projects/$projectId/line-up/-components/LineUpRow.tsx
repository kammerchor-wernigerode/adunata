import type { Member } from '@/api/generated/model'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type LineUpRowProps = { member: Member; section?: string; inLineUp: boolean; ticked: boolean; disabled: boolean; onTick: (ticked: boolean) => void }

/** A row of the page "Edit line-up" with name and section. A member of the line-up has no check box and carries "in the line-up", and "Inactive" when inactive. A ticked member carries "joins". */
export function LineUpRow({ member, section, inLineUp, ticked, disabled, onTick }: LineUpRowProps) {
  const translate = useTranslate()
  const id = `line-up-member-${member.id}`
  const state = inLineUp ? [translate('line-up-in'), ...(member.active ? [] : [translate('member-inactive')])].join(', ') : ticked ? translate('line-up-joins') : ''
  const text = (
    <>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="min-w-0 font-normal wrap-anywhere">
          {member.firstName} {member.lastName}
        </span>
        {section && <span className="text-sm text-muted-foreground">{section}</span>}
      </span>
      {state && <span className="ml-auto text-sm text-muted-foreground">{state}</span>}
    </>
  )
  if (inLineUp) return <li className="flex min-h-11 items-center gap-3 py-2 pl-8">{text}</li>
  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} disabled={disabled} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 font-normal">
        {text}
      </label>
    </li>
  )
}
