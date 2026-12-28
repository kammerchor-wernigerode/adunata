import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { BaseSyntheticEvent, ReactElement } from 'react'
import { useId, useState } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { changeProject, createProject, getGetProjectQueryKey, getListGatheringsQueryKey, getListProjectsQueryKey } from '@/api/generated/api'
import { CreateProjectBody } from '@/api/generated/api.zod'
import type { Project, ProjectChange, FieldError as ServerFieldError } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import type { Translate } from '@/l10n/translate'
import { useTranslate } from '@/l10n/translate'
import { statusOf } from '@/lib/dataOf'
import { trimmed } from '@/lib/invisibleCharacter'
import { schemaResolver } from '@/lib/schemaCheck'
import { finished } from '@/lib/succeeded'
import { DeleteProject } from './DeleteProject'

type Values = { name: string; description: string }

const fields = ['name', 'description'] as const

/** Whether a query lists projects or gatherings, which both name projects. */
function namesProjects({ queryKey }: { queryKey: readonly unknown[] }) {
  return [getListProjectsQueryKey()[0], getListGatheringsQueryKey()[0]].some((prefix) => String(queryKey[0]).startsWith(prefix))
}

function errorMessage(translate: Translate, error: ServerFieldError, values: Values): string {
  switch (error.code) {
    case 'required':
      return translate('error-field-required')
    case 'tooLong':
      return error.field === 'description'
        ? translate('error-project-description-too-long', { count: String(Array.from(trimmed(values.description)).length) })
        : translate('error-field-too-long')
    case 'taken':
      return translate('error-project-taken', { conflict: error.conflict ?? '' })
    case 'invalid':
      return translate('error-invalid')
    default:
      return translate('error-unexpected')
  }
}

export function ProjectForm({ project }: { project?: Project }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [refusal, setRefusal] = useState('')
  const form = useForm<Values>({
    defaultValues: { name: project?.name ?? '', description: project?.description ?? '' },
    resolver: schemaResolver(CreateProjectBody, (error, values) => errorMessage(translate, error, values)),
    shouldFocusError: false,
  })
  const { errors, isSubmitting } = form.formState
  const focusAfterSave = useFocusAfterSave(isSubmitting)

  function submit(event: BaseSyntheticEvent) {
    focusAfterSave.press(`${id}-save`)
    return form.handleSubmit(saveOrRefuse, focusFirstRefused)(event)
  }

  function focusFirstRefused(refused: FieldErrors<Values>) {
    setRefusal('')
    const first = fields.find((field) => refused[field])
    if (first) focusAfterSave.focus(`${id}-${first}`)
  }

  async function saveOrRefuse(values: Values) {
    if (!(await finished(() => save(values)))) refuseUnexpectedly()
  }

  function refuseUnexpectedly() {
    setRefusal(translate('error-unexpected'))
    focusAfterSave.focusPressed()
  }

  async function save(values: Values) {
    setRefusal('')
    const change: ProjectChange = { name: values.name, description: values.description }
    const result = project ? await changeProject(project.id, change) : await createProject(change)
    if (result.status === 200 || result.status === 201) {
      await queryClient.invalidateQueries({ predicate: namesProjects })
      return navigate({ to: '/projects/$projectId', params: { projectId: String(result.data.id) }, state: { saved: result.data.name } })
    }
    if (result.status === 422) {
      for (const error of result.data.errors) {
        const field = fields.find((candidate) => candidate === error.field)
        if (field) form.setError(field, { type: 'server', message: errorMessage(translate, error, values) })
      }
      const first = fields.find((field) => result.data.errors.some((error) => error.field === field))
      if (first) return focusAfterSave.focus(`${id}-${first}`)
      return refuseUnexpectedly()
    }
    if (result.status === 401) return navigate({ to: '/sign-in' })
    if (project && statusOf(result) === 404) return gone(project)
    return refuseUnexpectedly()
  }

  /** Drops a deleted project and refetches the lists and gatherings that still name it. */
  function forget(deleted: Project) {
    queryClient.removeQueries({ queryKey: getGetProjectQueryKey(deleted.id) })
    void queryClient.invalidateQueries({ predicate: namesProjects })
  }

  function gone(deleted: Project) {
    forget(deleted)
    return navigate({ to: '/gatherings' })
  }

  function cancel() {
    if (project) return navigate({ to: '/projects/$projectId', params: { projectId: String(project.id) } })
    return navigate({ to: '/gatherings' })
  }

  function labelled(name: (typeof fields)[number], label: string, input: ReactElement) {
    const error = errors[name]
    return (
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
        {input}
        <FieldError id={`${id}-${name}-error`} errors={error ? [{ message: error.message }] : []} />
      </Field>
    )
  }

  function inputProps(name: (typeof fields)[number]) {
    const invalid = errors[name] !== undefined
    return {
      id: `${id}-${name}`,
      'aria-invalid': invalid ? true : undefined,
      'aria-describedby': invalid ? `${id}-${name}-error` : undefined,
      ...form.register(name),
    }
  }

  return (
    <>
      <Section>
        <form noValidate onSubmit={submit}>
          <fieldset disabled={isSubmitting} className="contents">
            <FieldGroup>
              <div role="alert" className="empty:hidden">
                {refusal && <Alert variant="error">{refusal}</Alert>}
              </div>
              {labelled('name', translate('section-name'), <Input autoComplete="off" aria-required="true" {...inputProps('name')} />)}
              {labelled('description', translate('gathering-description'), <Textarea rows={6} {...inputProps('description')} />)}
              <div className="flex flex-wrap gap-3">
                <Button id={`${id}-save`} type="submit" disabled={isSubmitting}>
                  {translate('member-save')}
                </Button>
                <Button type="button" variant="outline" onClick={() => void cancel()}>
                  {translate('member-cancel')}
                </Button>
              </div>
            </FieldGroup>
          </fieldset>
        </form>
      </Section>
      {project && (
        <DeleteProject
          key={project.id}
          project={project}
          locked={isSubmitting}
          onDeleted={() => {
            forget(project)
            return navigate({ to: '/gatherings', state: { deleted: project.name }, replace: true })
          }}
        />
      )}
    </>
  )
}
