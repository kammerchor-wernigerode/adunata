import type { ShortlistedMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'

export function ShortlistNames({ members, className }: { members: ShortlistedMember[]; className?: string }) {
  const translate = useTranslate()
  return (
    <ul className={className}>
      {members.map((member) => (
        <li key={member.memberId} className="min-w-0 break-inside-avoid wrap-anywhere">
          <span className="font-medium">
            {member.firstName} {member.lastName}
          </span>
          {!member.active && <span className="text-muted-foreground"> {translate('member-inactive')}</span>}
        </li>
      ))}
    </ul>
  )
}
