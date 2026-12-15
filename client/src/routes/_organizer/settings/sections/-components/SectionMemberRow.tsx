import type { Member } from '@/api/generated/model'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type SectionMemberRowProps = { member: Member; inThisSection: boolean; otherSection?: string; ticked: boolean; onTick: (ticked: boolean) => void }

/** A row of the list "Members" in the form of a section with a check box and the name. Its end says what a save does: "in Tenor" for an unticked member of another section, "moves from Tenor" once ticked and "loses the section" for a member of this section without a tick. */
export function SectionMemberRow({ member, inThisSection, otherSection, ticked, onTick }: SectionMemberRowProps) {
  const translate = useTranslate()
  const id = `section-member-${member.id}`

  function note() {
    if (otherSection) return translate(ticked ? 'section-member-moves' : 'section-member-in', { section: otherSection })
    return inThisSection && !ticked ? translate('section-member-loses') : ''
  }

  const text = note()
  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2 font-normal">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-medium wrap-anywhere">
            {member.firstName} {member.lastName}
          </span>
          {!member.active && (
            <Badge variant="outline" className="border-dashed text-muted-foreground">
              {translate('member-inactive')}
            </Badge>
          )}
        </span>
        {text && <span className="ml-auto min-w-0 text-sm text-muted-foreground wrap-anywhere">{text}</span>}
      </label>
    </li>
  )
}
