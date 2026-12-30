import { Link } from '@tanstack/react-router'
import type { GatheringProject } from '@/api/generated/model'
import { useLocale, useTranslate } from '@/l10n/translate'

/** "Part of" with the name of each project of a gathering as a link to its page, joined as places are joined. Renders nothing without a project. */
export function PartOfProjects({ projects }: { projects: GatheringProject[] }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  if (projects.length === 0) return null
  const marker = '\u0000'
  const [before, after] = translate('gathering-part-of', { count: projects.length, names: marker }).split(marker)
  const parts = new Intl.ListFormat(locale, { type: 'conjunction' }).formatToParts(projects.map((project) => project.name))
  const linked = projects.values()
  return (
    <p className="max-w-reading text-sm wrap-anywhere text-muted-foreground">
      {before}
      {parts.map((part) => {
        const project = part.type === 'element' ? linked.next().value : undefined
        if (!project) return part.value
        return (
          <Link key={project.id} to="/projects/$projectId" params={{ projectId: String(project.id) }} className="font-medium">
            {part.value}
          </Link>
        )
      })}
      {after}
    </p>
  )
}
