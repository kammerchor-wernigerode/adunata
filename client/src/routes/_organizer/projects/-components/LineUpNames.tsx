import { Link } from '@tanstack/react-router'
import type { LineUpMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'

/** The names of members of a line-up as a list of links to the page of each member in the project, alphabetical as the server sends them, each inactive member followed by "Inactive". */
export function LineUpNames({ projectId, members, className }: { projectId: number; members: LineUpMember[]; className?: string }) {
  const translate = useTranslate()
  return (
    <ul className={className}>
      {members.map((member) => (
        <li key={member.memberId} className="min-w-0 break-inside-avoid wrap-anywhere">
          <Link to="/projects/$projectId/members/$memberId" params={{ projectId: String(projectId), memberId: String(member.memberId) }} className="font-medium">
            {member.firstName} {member.lastName}
          </Link>
          {!member.active && <span className="text-muted-foreground"> {translate('member-inactive')}</span>}
        </li>
      ))}
    </ul>
  )
}
