import type { GatheringLineUpMember } from '@/api/generated/model'
import { Checkbox } from '@/components/ui/checkbox'
import { useTranslate } from '@/l10n/translate'

type GatheringLineUpRowProps = { member: GatheringLineUpMember; section?: string; ticked: boolean; disabled: boolean; onTick: (ticked: boolean) => void }

/** A row of the page "Line-up at this gathering" with a check box, name and section. A ticked member stands at the gathering and carries the response there, an unticked one carries "taken out" or the change that "Save" makes. */
export function GatheringLineUpRow({ member, section, ticked, disabled, onTick }: GatheringLineUpRowProps) {
  const translate = useTranslate()
  const id = `gathering-line-up-${member.invitationId}`

  function state() {
    if (member.takenOut) return translate(ticked ? 'taken-out-coming-back' : 'taken-out-state')
    if (!ticked) return translate(member.status === 'accepted' || member.status === 'tentative' ? 'taken-out-removing-lapsing' : 'taken-out-removing')
    return [translate(`status-${member.status}`), ...(member.notified ? [] : [translate('notify-not-notified')])].join(', ')
  }

  return (
    <li className="flex items-center gap-3">
      <Checkbox id={id} checked={ticked} disabled={disabled} onCheckedChange={(checked) => onTick(checked === true)} />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2 font-normal">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="min-w-0 font-normal wrap-anywhere">
            {member.firstName} {member.lastName}
          </span>
          {section && <span className="text-sm text-muted-foreground">{section}</span>}
        </span>
        <span className="ml-auto text-right text-sm text-muted-foreground">{state()}</span>
      </label>
    </li>
  )
}
