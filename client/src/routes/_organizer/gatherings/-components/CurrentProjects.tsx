import { Link } from '@tanstack/react-router'
import type { Project } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { useLocale, useTranslate } from '@/l10n/translate'
import { projectSpan } from './projectSpan'

export function CurrentProjects({ projects }: { projects: Project[] }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  return (
    <Section padded={false} className="overflow-hidden">
      <ul className="divide-y divide-border">
        {projects.map((project) => (
          <li
            key={project.id}
            className="flex min-h-12 flex-wrap items-center gap-x-4 px-4 py-2 @columns/page:grid @columns/page:grid-cols-[var(--container-project-name)_minmax(0,1fr)]"
          >
            <Link to="/projects/$projectId" params={{ projectId: String(project.id) }} className="min-w-0 wrap-anywhere">
              {project.name}
            </Link>
            <span className="text-sm text-muted-foreground">{projectSpan(project, locale, translate)}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
