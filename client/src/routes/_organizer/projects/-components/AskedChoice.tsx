import type { AskedMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { MemberRow } from '@/participation/invite/MemberRow'

type AskedChoiceProps = { members: AskedMember[]; ticked: number[]; disabled: boolean; onTick: (memberId: number, ticked: boolean) => void }

export function AskedChoice({ members, ticked, disabled, onTick }: AskedChoiceProps) {
  const translate = useTranslate()
  return (
    <ul className="-mx-5 scroll-py-3 divide-y divide-border overflow-y-auto px-5" style={{ minHeight: `min(8rem, ${members.length * 2.75}rem)` }}>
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
