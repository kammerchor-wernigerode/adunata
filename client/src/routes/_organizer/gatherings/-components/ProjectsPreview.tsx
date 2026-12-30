import { useQueries } from '@tanstack/react-query'
import { getListLineUpQueryOptions } from '@/api/generated/api'
import type { Gathering, Project } from '@/api/generated/model'
import { Frame } from '@/components/Frame'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'

type Props = {
  ticked: number[]
  projects: Project[]
  gathering?: Gathering
  invited: number | undefined
  /** The last day of the form as an ISO date, or empty while none is chosen. */
  lastDay: string
  today: string
  /** Whether the last change of a tick met known counts of the gathering. Only then the hidden region speaks the first sentence. */
  announce: boolean
}

/** Below the check boxes of the field "Projects", what saving does to the members of the gathering: how many members of the ticked line-ups stand at it, or that everyone stays when it leaves a project and joins none. A tick that also joins a project shows no such sentence, because the step "Check the change" speaks for it. Left out when nothing changes. */
export function ProjectsPreview({ ticked, projects, gathering, invited, lastDay, today, announce }: Props) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const stored = gathering?.projectIds ?? []
  const canJoin = invited === 0 && !gathering?.cancelled && !(lastDay && lastDay < today)
  const joining = canJoin ? projects.filter((project) => ticked.includes(project.id)) : []
  const lineUps = useQueries({ queries: joining.map((project) => getListLineUpQueryOptions(project.id)) })
  const leaving = !gathering?.ended && invited !== undefined && invited > 0 && stored.some((projectId) => !ticked.includes(projectId)) && ticked.every((projectId) => stored.includes(projectId))

  function joiningSentences(): string[] {
    const loaded = joining.map((project, index) => {
      const query = lineUps[index]
      return query?.isSuccess && query.data.status === 200 ? { project, members: query.data.data } : undefined
    })
    if (loaded.some((lineUp) => lineUp === undefined)) return []
    const lists = loaded.filter((lineUp) => lineUp !== undefined)
    const everyone = lists.flatMap((lineUp) => lineUp.members)
    const lineUpsOf = new Map<number, number>()
    for (const member of everyone.filter((candidate) => candidate.active)) lineUpsOf.set(member.memberId, (lineUpsOf.get(member.memberId) ?? 0) + 1)
    if (lineUpsOf.size === 0) return []
    const named = lists.filter((lineUp) => lineUp.members.some((member) => member.active)).map((lineUp) => lineUp.project)
    const shared = [...lineUpsOf.values()].filter((count) => count > 1).length
    const args = { count: lineUpsOf.size, projects: named.length, names: joinPlaces(named.map((project) => project.name), locale), shared }
    const first = translate(shared === 0 ? 'projects-preview-join' : named.length === 2 ? 'projects-preview-join-both' : 'projects-preview-join-several', args)
    const inactive = new Set(everyone.filter((member) => !member.active).map((member) => member.memberId)).size
    return inactive > 0 ? [first, translate('projects-preview-inactive', { count: inactive })] : [first]
  }

  const sentences = leaving ? [translate('projects-preview-leave', { count: invited })] : joiningSentences()

  return (
    <>
      {sentences.length > 0 && (
        <Frame data-slot="projects-preview" className="mt-3">
          {sentences.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </Frame>
      )}
      <p role="status" data-slot="projects-preview-status" className="sr-only">
        {announce ? sentences[0] : undefined}
      </p>
    </>
  )
}
