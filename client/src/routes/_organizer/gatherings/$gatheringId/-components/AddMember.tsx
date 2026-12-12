import { Link } from '@tanstack/react-router'
import type { GatheringProject } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

/** The links that open the page "Edit line-up" of the projects of a gathering with the overview as origin: "Add member" for one project and "Add member to {name}" for each of several. */
export function AddMember({ gatheringId, projects }: { gatheringId: number; projects: GatheringProject[] }) {
  const translate = useTranslate()
  return projects.map((project) => (
    <Button key={project.id} asChild variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal wrap-anywhere">
      <Link to="/projects/$projectId/line-up" params={{ projectId: String(project.id) }} search={{ gathering: gatheringId }}>
        {projects.length === 1 ? translate('line-up-add-member') : translate('line-up-add-member-to', { name: project.name })}
      </Link>
    </Button>
  ))
}
