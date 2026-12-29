import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { BaseSyntheticEvent, ReactElement } from 'react'
import { useId } from 'react'
import { useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { changeProject, createProject, getGetProjectQueryKey, getListGatheringsQueryKey, getListProjectsQueryKey } from '@/api/generated/api'
import { CreateProjectBody } from '@/api/generated/api.zod'
import type { Project, ProjectChange } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { statusOf } from '@/lib/source'
import { trimmed } from '@/lib/invisibleCharacter'
import { errorOfRefusal, formTexts, messageOfAnswer, messageOfError } from '@/lib/refusal'
import { schemaResolver } from '@/lib/schemaCheck'
import { clearStoredChoices } from '@/participation/invite/storedChoices'
import { DeleteProject } from './DeleteProject'

type Values = { name: string; description: string }

const fields = ['name', 'description'] as const

/** Whether a query lists projects or gatherings, which both name projects. */
function namesProjects({ queryKey }: { queryKey: readonly unknown[] }) {
  return [getListProjectsQueryKey()[0], getListGatheringsQueryKey()[0]].some((prefix) => String(queryKey[0]).startsWith(prefix))
}

const saveTexts = { ...formTexts, 'name.taken': 'error-project-taken' }

export function ProjectForm({ project }: { project?: Project }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useForm<Values>({
    defaultValues: { name: project?.name ?? '', description: project?.description ?? '' },
    resolver: schemaResolver(CreateProjectBody),
    shouldFocusError: false,
  })
  const { errors } = form.formState
  const { action, pending, failure, submit: run, reset } = useSubmission()
  const description = useWatch({ control: form.control, name: 'description' })
  const texts = {
    ...saveTexts,
    'description.tooLong': { id: 'error-project-description-too-long', args: { count: String(Array.from(trimmed(description)).length) } },
  }
  const focusAfterSave = useFocusAfterSave(pending)

  function submit(event: BaseSyntheticEvent) {
    focusAfterSave.press(`${id}-save`)
    return form.handleSubmit((values) => run(() => save(values), `${id}-save`), focusFirstRefused)(event)
  }

  function focusFirstRefused(refused: FieldErrors<Values>) {
    reset()
    const first = fields.find((field) => refused[field])
    if (first) focusAfterSave.focus(`${id}-${first}`)
  }

  async function save(values: Values): Promise<Outcome> {
    const change: ProjectChange = { name: values.name, description: values.description }
    const result = project ? await changeProject(project.id, change) : await createProject(change)
    await shownLongEnough()
    if (result.status === 200 || result.status === 201) {
      await queryClient.invalidateQueries({ predicate: namesProjects })
      await navigate({ to: '/projects/$projectId', params: { projectId: String(result.data.id) }, state: { saved: result.data.name } })
      return true
    }
    if (result.status === 422) {
      for (const error of result.data.errors) {
        const field = fields.find((candidate) => candidate === error.field)
        if (field) form.setError(field, errorOfRefusal(error))
      }
      const first = fields.find((field) => result.data.errors.some((error) => error.field === field))
      if (!first) return messageOfAnswer(result, saveTexts)
      focusAfterSave.focus(`${id}-${first}`)
      return true
    }
    if (result.status === 401) {
      clearStoredChoices()
      await navigate({ to: '/sign-in' })
      return true
    }
    if (project && statusOf(result) === 404) {
      queryClient.removeQueries({ queryKey: getGetProjectQueryKey(project.id) })
      void queryClient.invalidateQueries({ predicate: namesProjects })
      await navigate({ to: '/gatherings' })
      return true
    }
    return messageOfAnswer(result, saveTexts)
  }

  function cancel() {
    if (project) return navigate({ to: '/projects/$projectId', params: { projectId: String(project.id) } })
    return navigate({ to: '/gatherings' })
  }

  function labelled(name: (typeof fields)[number], label: string, input: ReactElement) {
    const message = messageOfError(name, errors[name], texts)
    return (
      <Field data-invalid={message ? true : undefined}>
        <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
        {input}
        <FieldError id={`${id}-${name}-error`} errors={message ? [{ message: translate(message.id, message.args) }] : []} />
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
          <FieldGroup>
            <div role="alert" className="empty:hidden">
              {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
            </div>
            <fieldset disabled={pending} className="contents">
              {labelled('name', translate('section-name'), <Input autoComplete="off" aria-required="true" {...inputProps('name')} />)}
              {labelled('description', translate('gathering-description'), <Textarea rows={6} {...inputProps('description')} />)}
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <ActionButton id={`${id}-save`} action={action} runningText="running-save" type="submit">
                {translate('member-save')}
              </ActionButton>
              <Button type="button" variant="outline" disabled={pending} onClick={() => void cancel()}>
                {translate('member-cancel')}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </Section>
      {project && (
        <DeleteProject
          key={project.id}
          project={project}
          locked={pending}
          onDeleted={() => {
            queryClient.removeQueries({ queryKey: getGetProjectQueryKey(project.id) })
            void queryClient.invalidateQueries({ predicate: namesProjects })
            return navigate({ to: '/gatherings', state: { deleted: project.name }, replace: true })
          }}
        />
      )}
    </>
  )
}
