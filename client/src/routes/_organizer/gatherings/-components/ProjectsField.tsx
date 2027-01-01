import { ChevronDownIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { Gathering, Project } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { FieldError, FieldLegend, FieldSet } from '@/components/ui/field'
import { useTranslate } from '@/l10n/translate'

/** Projects that always stand open, besides every ticked one. */
const openProjects = 4

type Props = {
  id: string
  projects: Project[]
  namedByNotice: boolean
  disabled: boolean
  gathering?: Gathering
  /** The project the form was opened from, which stands open like a ticked one. */
  origin?: number
  value: number[]
  onChange: (projectIds: number[]) => void
  error?: string
  /** What saving does to the members of the gathering, below the check boxes. */
  preview?: ReactNode
}

/** The projects a gathering lies in, as check boxes. A cancelled gathering sees only the projects it lies in, because it can only leave them. */
export function ProjectsField({ id, projects, namedByNotice, disabled, gathering, origin, value, onChange, error, preview }: Props) {
  const translate = useTranslate()
  const [firstTicks] = useState(value)
  const tickedAtStart = origin === undefined ? firstTicks : [...firstTicks, origin]
  const stored = gathering?.projectIds ?? []
  const onlyLeaves = gathering?.cancelled === true
  const shown = projects.filter((project) => stored.includes(project.id) || (!onlyLeaves && (!project.past || tickedAtStart.includes(project.id))))
  const open = shown.filter((project, index) => index < openProjects || tickedAtStart.includes(project.id))
  const more = shown.filter((project) => !open.includes(project))
  if (shown.length === 0 && !error) return null

  function checkbox(project: Project) {
    const checkboxId = `${id}-${project.id}`
    return (
      <div key={project.id} className="flex items-center gap-3">
        <Checkbox
          id={checkboxId}
          checked={value.includes(project.id)}
          onCheckedChange={(checked) => onChange(checked === true ? [...value, project.id] : value.filter((ticked) => ticked !== project.id))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <label htmlFor={checkboxId} className="flex min-h-11 min-w-0 flex-1 items-center py-2 wrap-anywhere">
          {project.name}
        </label>
      </div>
    )
  }

  return (
    <FieldSet data-part="projects" disabled={disabled} data-invalid={error ? true : undefined} className="min-w-0 gap-0">
      {!namedByNotice && (
        <FieldLegend id={`${id}-legend`} tabIndex={-1} variant="label">
          {translate('projects-field')}
        </FieldLegend>
      )}
      {open.map(checkbox)}
      {more.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="group h-auto min-h-11 justify-start py-2 text-left whitespace-normal aria-expanded:bg-card">
              {translate('projects-more', { count: more.length })}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>{more.map(checkbox)}</CollapsibleContent>
        </Collapsible>
      )}
      <FieldError id={`${id}-error`} tabIndex={-1} errors={error ? [{ message: error }] : []} />
      {preview}
    </FieldSet>
  )
}
