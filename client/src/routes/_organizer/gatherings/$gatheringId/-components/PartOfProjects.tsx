import type { ComponentProps } from 'react'
import { Link } from '@tanstack/react-router'
import type { GatheringProject } from '@/api/generated/model'
import { useLocale, useTranslate } from '@/l10n/translate'

/** "Part of" with the name of each project of a gathering as a link to its page, joined as places are joined. */
export function PartOfProjects({ projects, ...props }: Omit<ComponentProps<'p'>, 'children' | 'className'> & { projects: GatheringProject[] }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const marker = '\u0000'
  const [before, after] = translate('gathering-part-of', { count: projects.length, names: marker }).split(marker)
  const parts = new Intl.ListFormat(locale, { type: 'conjunction' }).formatToParts(projects.map((project) => project.name))
  const linked = projects.values()
  return (
    <p className="max-w-reading text-sm wrap-anywhere text-muted-foreground" {...props}>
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
