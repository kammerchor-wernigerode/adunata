import type { LineUpMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'

/** The names of members of a line-up as a list, alphabetical as the server sends them, each inactive member followed by "Inactive". */
export function LineUpNames({ members, className }: { members: LineUpMember[]; className?: string }) {
  const translate = useTranslate()
  return (
    <ul className={className}>
      {members.map((member) => (
        <li key={member.memberId} className="min-w-0 break-inside-avoid wrap-anywhere">
          {member.firstName} {member.lastName}
          {!member.active && <span className="text-muted-foreground"> {translate('member-inactive')}</span>}
        </li>
      ))}
    </ul>
  )
}
