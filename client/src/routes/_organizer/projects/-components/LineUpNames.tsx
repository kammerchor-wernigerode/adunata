import type { LineUpMember, ResponseCounts } from '@/api/generated/model'
import { type Translate, useTranslate } from '@/l10n/translate'

const statuses = ['accepted', 'tentative', 'declined', 'pending'] as const

/** How a member stands across the open gatherings of the project, such as "3 yes, 1 no", leaving out every part with 0. */
function standing(counts: ResponseCounts, translate: Translate): string {
  return statuses
    .filter((status) => counts[status] > 0)
    .map((status) => translate(`line-up-count-${status}`, { count: counts[status] }))
    .join(', ')
}

/** The names of members of a line-up as a list, alphabetical as the server sends them, each followed by how the member stands and an inactive member by "Inactive". */
export function LineUpNames({ members, className }: { members: LineUpMember[]; className?: string }) {
  const translate = useTranslate()
  return (
    <ul className={className}>
      {members.map((member) => {
        const counts = standing(member.counts, translate)
        return (
          <li key={member.memberId} className="min-w-0 break-inside-avoid wrap-anywhere">
            {member.firstName} {member.lastName}
            {counts && <span className="text-sm text-muted-foreground"> {counts}</span>}
            {!member.active && <span className="text-sm text-muted-foreground"> {translate('member-inactive')}</span>}
          </li>
        )
      })}
    </ul>
  )
}
