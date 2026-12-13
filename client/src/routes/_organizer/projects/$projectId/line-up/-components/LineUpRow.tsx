import type { LineUpMember, Member } from '@/api/generated/model'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type LineUpRowProps = { member: Member; section?: string; inLineUp?: LineUpMember; ticked: boolean; disabled: boolean; onTick: (ticked: boolean) => void }

/** A row of the page "Edit line-up" with a check box, name and section. A ticked member of the line-up carries "in the line-up", and "Inactive" when inactive. A member of the line-up without a tick carries "is removed" with the acceptances that lapse. A ticked member outside the line-up carries "joins". */
export function LineUpRow({ member, section, inLineUp, ticked, disabled, onTick }: LineUpRowProps) {
  const translate = useTranslate()
  const id = `line-up-member-${member.id}`

  function state() {
    if (!inLineUp) return ticked ? translate('line-up-joins') : ''
    if (ticked) return [translate('line-up-in'), ...(member.active ? [] : [translate('member-inactive')])].join(', ')
    return inLineUp.lapsingAcceptances > 0 ? translate('line-up-removed-lapsing', { count: inLineUp.lapsingAcceptances }) : translate('line-up-removed')
  }

  const text = state()
  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} disabled={disabled} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 font-normal">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="min-w-0 font-normal wrap-anywhere">
            {member.firstName} {member.lastName}
          </span>
          {section && <span className="text-sm text-muted-foreground">{section}</span>}
        </span>
        {text && <span className="ml-auto text-right text-sm text-muted-foreground">{text}</span>}
      </label>
    </li>
  )
}
