import type { ReactNode } from 'react'
import type { Member } from '@/api/generated/model'
import { Checkbox } from '@/components/ui/checkbox'

type MemberRowProps = { member: Pick<Member, 'id' | 'firstName' | 'lastName'>; section?: string; label?: string; note?: ReactNode; ticked: boolean; disabled?: boolean; onTick: (ticked: boolean) => void }

/** A row of the choice with name and section. A member with a label, such as "invited", has no check box and carries the label. A member with a note, such as "shortlisted", keeps the check box and carries the note. */
export function MemberRow({ member, section, label, note, ticked, disabled, onTick }: MemberRowProps) {
  const id = `invite-member-${member.id}`
  const text = (
    <>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="min-w-0 font-medium wrap-anywhere">
          {member.firstName} {member.lastName}
        </span>
        {section && <span className="text-sm text-muted-foreground">{section}</span>}
      </span>
      {(label ?? note) && <span className="ml-auto text-right text-sm text-muted-foreground">{label ?? note}</span>}
    </>
  )
  if (label) return <li className="flex min-h-11 items-center gap-3 py-2 pl-8">{text}</li>
  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} disabled={disabled} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2">
        {text}
      </label>
    </li>
  )
}
