import type { Member } from '@/api/generated/model'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type MemberRowProps = { member: Member; section?: string; invited: boolean; ticked: boolean; onTick: (ticked: boolean) => void }

/** A row of the choice with name and section. An invited member has no check box and carries "invited". */
export function MemberRow({ member, section, invited, ticked, onTick }: MemberRowProps) {
  const translate = useTranslate()
  const id = `invite-member-${member.id}`
  const text = (
    <>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="min-w-0 font-medium wrap-anywhere">
          {member.firstName} {member.lastName}
        </span>
        {section && <span className="text-sm text-muted-foreground">{section}</span>}
      </span>
      {invited && <span className="ml-auto text-sm text-muted-foreground">{translate('invite-invited')}</span>}
    </>
  )
  if (invited) return <li className="flex min-h-11 items-center gap-3 py-2 pl-8">{text}</li>
  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2">
        {text}
      </label>
    </li>
  )
}
