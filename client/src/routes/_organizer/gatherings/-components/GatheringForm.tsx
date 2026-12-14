import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { useEffect, useId, useLayoutEffect, useRef, useState, type BaseSyntheticEvent, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form'
import {
  changeGathering,
  createGathering,
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListProjectsQueryKey,
  getListProjectsQueryOptions,
  useListProjects,
} from '@/api/generated/api'
import type { Gathering, GatheringInput, Project, FieldError as ServerFieldError } from '@/api/generated/model'
import { DatePicker } from '@/components/DatePicker'
import { DayStrip } from '@/components/DayStrip'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChoice } from '@/components/ui/radio-group-choice'
import { Textarea } from '@/components/ui/textarea'
import { formatDay, formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad, statusOf } from '@/lib/dataOf'
import { finished } from '@/lib/succeeded'
import { PlacesField, type PlacesFieldHandle } from './PlacesField'
import { ProjectsField } from './ProjectsField'
import { ProjectsPreview } from './ProjectsPreview'
import { message } from './fieldMessage'
import { deadlineDays, deadlineProblem, lastDayToAnswer, type DeadlineUnit } from './deadline'

/** The error type of `projectIds` when the server refuses a join, whose text already says why the gathering can only leave its projects. */
const joinRefusal = 'join'

const fields = ['projectIds', 'title', 'places', 'description', 'firstDay', 'lastDay', 'responseDeadlineDays'] as const

/** The form that creates a gathering or, given one, changes it. Opened from the page of a project, it starts with that project ticked and returns there. */
export function GatheringForm({ gathering, project }: { gathering?: Gathering; project?: number }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { locale } = useLocale()
  const [refusal, setRefusal] = useState('')
  const [saved, setSaved] = useState<Gathering>()
  const places = useRef<PlacesFieldHandle>(null)
  const focusAfterSave = useRef<string>(undefined)
  const projectsQuery = useListProjects()
  const projects = failedToLoad(projectsQuery) ? undefined : dataOf(projectsQuery.data)
  const [settledOrigin, setSettledOrigin] = useState(() => originIn(projects, project))
  if (settledOrigin === undefined && projects !== undefined) {
    setSettledOrigin(originIn(projects, project))
    if (project !== undefined) setRefusal('')
  }
  const origin = settledOrigin?.project
  const returnTo = settledOrigin ? origin : project
  const form = useForm<GatheringInput>({
    defaultValues: gathering
      ? {
          title: gathering.title,
          places: gathering.places,
          description: gathering.description ?? '',
          firstDay: gathering.firstDay,
          lastDay: gathering.lastDay,
          projectIds: gathering.projectIds,
        }
      : { title: '', places: [], description: '', firstDay: '', lastDay: '', projectIds: origin ? [origin] : [] },
  })
  const { errors, isSubmitting } = form.formState
  const chosenFirstDay = useWatch({ control: form.control, name: 'firstDay' })
  const chosenLastDay = useWatch({ control: form.control, name: 'lastDay' })
  const [tickChanged, setTickChanged] = useState(false)
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [deadlineAmount, setDeadlineAmount] = useState(gathering?.responseDeadlineDays ? String(gathering.responseDeadlineDays) : '')
  const [deadlineUnit, setDeadlineUnit] = useState<DeadlineUnit>('days')
  const chosenDeadline = deadlineDays(deadlineAmount, deadlineUnit)
  const originApplied = useRef(gathering !== undefined || origin !== undefined)

  useLayoutEffect(() => {
    if (originApplied.current || origin === undefined) return
    originApplied.current = true
    form.setValue('projectIds', [origin])
  }, [origin, form])

  useEffect(() => {
    if (saved && !isSubmitting) form.setFocus('title')
  }, [saved, isSubmitting, form])

  useEffect(() => {
    if (isSubmitting || !focusAfterSave.current) return
    document.getElementById(focusAfterSave.current)?.focus()
    focusAfterSave.current = undefined
  }, [isSubmitting])

  function saveOrRefuse(addAnother: boolean) {
    return async (values: GatheringInput) => {
      const responseDeadlineDays = deadlineDays(deadlineAmount, deadlineUnit)
      const problem = deadlineProblem(responseDeadlineDays, values.firstDay, today, gathering?.lastDayToAnswer)
      if (problem || responseDeadlineDays === undefined) {
        form.setError('responseDeadlineDays', {
          type: 'client',
          message: translate(problem === 'deadlineInPast' ? 'error-deadline-in-past' : 'error-deadline-invalid'),
        })
        focusAfterSave.current = `${id}-responseDeadlineDays`
        return
      }
      if (!(await finished(() => saveWithTicks(values, responseDeadlineDays, addAnother)))) setRefusal(translate('error-unexpected'))
    }
  }

  async function saveWithTicks(values: GatheringInput, responseDeadlineDays: GatheringInput['responseDeadlineDays'], addAnother: boolean) {
    const projectIds = await ticksToSend(values.projectIds ?? [])
    if (projectIds !== undefined) await save({ ...values, projectIds, responseDeadlineDays }, addAnother)
  }

  /** The ticks to save. A new gathering from a project waits for a list of projects that still loads and adds the project of origin when that list holds it. Undefined when the session ended or when no usable list came, which names the failure and loads the list again. */
  async function ticksToSend(ticked: number[]) {
    if (gathering || project === undefined || settledOrigin !== undefined) return ticked
    const list = projectsQuery.isFetching ? await projectsQuery.refetch({ cancelRefetch: false }) : projectsQuery
    if (statusOf(list.data) === 401) return undefined
    const loaded = failedToLoad(list) ? undefined : dataOf(list.data)
    if (loaded === undefined) {
      setRefusal(translate('error-unexpected'))
      void projectsQuery.refetch()
      return undefined
    }
    const holdsOrigin = loaded.some((candidate) => candidate.id === project)
    return !holdsOrigin || ticked.includes(project) ? ticked : [...ticked, project]
  }

  function submit(addAnother: boolean) {
    return (event?: BaseSyntheticEvent) => {
      form.clearErrors('responseDeadlineDays')
      places.current?.commit()
      return form.handleSubmit(saveOrRefuse(addAnother))(event)
    }
  }

  async function save(values: GatheringInput, addAnother: boolean) {
    setRefusal('')
    setSaved(undefined)
    const result = gathering ? await changeGathering(gathering.id, values) : await createGathering(values)
    if (result.status === 200 || result.status === 201) {
      await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
      await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(result.data.id) })
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith('/api/projects/') })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(`/api/gatherings/${result.data.id}/`) })
      if (addAnother) return startNext(result.data)
      const { title, firstDay, lastDay, invitationCount } = result.data
      if (returnTo !== undefined && result.data.projectIds.includes(returnTo)) return navigate({ to: '/projects/$projectId', params: { projectId: String(returnTo) }, state: { savedGathering: { title, firstDay, lastDay, invitationCount } } })
      return navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: String(result.data.id) } })
    }
    if (result.status === 401) return navigate({ to: '/sign-in' })
    if (result.status !== 422) return setRefusal(translate('error-unexpected'))
    const projectErrors = result.data.errors.filter((error) => error.field === 'projectIds')
    if (projectErrors.length > 0) refuseProjects(values.projectIds ?? [], projectErrors)
    for (const error of result.data.errors) {
      if (error.field === 'projectIds') continue
      if ((fields as readonly string[]).includes(error.field)) {
        form.setError(error.field as FieldPath<GatheringInput>, { type: 'server', message: message(translate, error) })
      } else {
        setRefusal(message(translate, error))
      }
    }
    const first = fields.find((name) => result.data.errors.some((error) => error.field === name))
    if (first) focusAfterSave.current = first === 'projectIds' ? `${id}-projectIds-error` : `${id}-${first}`
  }

  /** Removes the ticks the server refused, names why at the field and keeps every other value. */
  function refuseProjects(ticked: number[], refused: ServerFieldError[]) {
    const deleted = refused.filter((error) => error.code === 'deleted').map((error) => Number(error.conflict))
    const joinRefused = refused.some((error) => error.code === 'invited' || error.code === 'cancelled')
    const kept = ticked.filter((projectId) => !deleted.includes(projectId) && (!joinRefused || (gathering?.projectIds ?? []).includes(projectId)))
    form.setValue('projectIds', kept)
    const texts = refused.map((error) => {
      if (error.code === 'invited') return translate('error-projects-invited')
      if (error.code === 'cancelled') return translate('error-projects-cancelled')
      if (error.code === 'deleted') return translate('error-project-deleted', { name: [...(projects ?? []), ...cachedProjects(), ...(settledOrigin?.firstList ?? [])].find((candidate) => String(candidate.id) === error.conflict)?.name ?? '' })
      return message(translate, error)
    })
    form.setError('projectIds', { type: joinRefused ? joinRefusal : 'server', message: texts.join(' ') })
    setSettledOrigin((current) => (current?.project !== undefined && deleted.includes(current.project) ? { ...current, project: undefined } : current))
    if (deleted.length > 0) {
      void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
    }
    if (joinRefused && gathering) void queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(gathering.id) })
  }

  /** The list of projects the cache holds now, which may be newer than the one this render saw. */
  function cachedProjects() {
    const cached = queryClient.getQueryData(getListProjectsQueryOptions().queryKey)
    return cached?.status === 200 ? cached.data : []
  }

  function startNext(stored: Gathering) {
    form.reset({ title: stored.title, places: stored.places, description: stored.description ?? '', firstDay: '', lastDay: '', projectIds: stored.projectIds })
    setSaved(stored)
  }

  function savedLine(stored: Gathering) {
    const marker = '\u0000'
    const [before, after] = translate('gathering-saved', {
      title: marker,
      span: formatSpan(stored.firstDay, stored.lastDay, locale),
    }).split(marker)
    return (
      <p>
        {before}
        <Link to="/gatherings/$gatheringId" params={{ gatheringId: String(stored.id) }}>
          {stored.title}
        </Link>
        {after}
      </p>
    )
  }

  function field(name: keyof GatheringInput, label: string, input: ReactNode) {
    return (
      <Field data-invalid={errors[name] ? true : undefined}>
        <FieldLabel id={`${id}-${name}-label`} htmlFor={`${id}-${name}`}>
          {label}
        </FieldLabel>
        {input}
        <FieldError id={`${id}-${name}-error`} errors={errors[name] ? [{ message: errors[name].message }] : []} />
      </Field>
    )
  }

  function moveLastDay(firstDay: string) {
    const { firstDay: previous, lastDay } = form.getValues()
    if (!previous || !lastDay) return
    const moved = addDays(parseISO(lastDay), differenceInCalendarDays(parseISO(firstDay), parseISO(previous)))
    form.setValue('lastDay', format(moved, 'yyyy-MM-dd'))
  }

  function described(name: keyof GatheringInput) {
    return {
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    }
  }

  function control(name: keyof GatheringInput) {
    return { id: `${id}-${name}`, ...described(name), ...form.register(name) }
  }

  function day(name: 'firstDay' | 'lastDay') {
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field: { ref, value, onChange } }) => (
          <DatePicker
            ref={ref}
            id={`${id}-${name}`}
            labelId={`${id}-${name}-label`}
            value={value}
            onChange={(chosen) => {
              if (name === 'firstDay') moveLastDay(chosen)
              onChange(chosen)
            }}
            firstDay={name === 'firstDay' ? today : chosenFirstDay || undefined}
            gridLabel={translate(name === 'firstDay' ? 'gathering-first-day' : 'gathering-last-day')}
            navigationLabel={translate(name === 'firstDay' ? 'gathering-first-day-months' : 'gathering-last-day-months')}
            className="h-auto min-h-11 w-full justify-between border-input py-2 text-left font-normal whitespace-normal"
            displayFormat={{ weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }}
            {...described(name)}
          />
        )}
      />
    )
  }

  function lastDaySentence(lastDay: string) {
    if (!lastDay) return null
    const marker = '\u0000'
    const [before, after] = translate('gathering-deadline-sentence', { day: marker }).split(marker)
    return (
      <p>
        {before}
        <strong>{formatDay(lastDay, locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
        {after}
      </p>
    )
  }

  function deadline() {
    const name = 'responseDeadlineDays'
    const lastDay = chosenFirstDay ? lastDayToAnswer(chosenFirstDay, 1) : undefined
    return (
      <FieldSet data-invalid={errors[name] ? true : undefined} className="min-w-0">
        <FieldLegend variant="label">{translate('gathering-deadline')}</FieldLegend>
        <p id={`${id}-${name}-question`}>{translate('gathering-deadline-question')}</p>
        <div className="flex flex-wrap items-start gap-2">
          <Input
            id={`${id}-${name}`}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className="w-20"
            aria-label={translate('gathering-deadline-amount')}
            value={deadlineAmount}
            onChange={(event) => setDeadlineAmount(event.target.value)}
            aria-invalid={errors[name] ? true : undefined}
            aria-describedby={[`${id}-${name}-question`, `${id}-${name}-hint`, errors[name] ? `${id}-${name}-error` : ''].filter(Boolean).join(' ')}
          />
          <RadioGroup
            variant="choice"
            className="w-auto min-w-0 flex-1 basis-48"
            value={deadlineUnit}
            onValueChange={(value) => setDeadlineUnit(value as DeadlineUnit)}
            aria-label={translate('gathering-deadline-unit')}
          >
            <RadioGroupChoice value="days" className="py-2">{translate('gathering-deadline-days')}</RadioGroupChoice>
            <RadioGroupChoice value="weeks" className="py-2">{translate('gathering-deadline-weeks')}</RadioGroupChoice>
          </RadioGroup>
          <span id={`${id}-${name}-day-label`} className="sr-only">
            {translate('gathering-deadline-last-day')}
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <DatePicker
              id={`${id}-${name}-day`}
              labelId={`${id}-${name}-day-label`}
              value={chosenFirstDay && chosenDeadline ? lastDayToAnswer(chosenFirstDay, chosenDeadline) : ''}
              onChange={(chosen) => {
                setDeadlineAmount(String(differenceInCalendarDays(parseISO(chosenFirstDay), parseISO(chosen)) - 1))
                setDeadlineUnit('days')
              }}
              firstDay={today}
              lastDay={lastDay}
              disabled={!chosenFirstDay}
              className="h-auto min-h-11 w-full justify-between border-input py-2 text-left font-normal whitespace-normal"
              gridLabel={translate('gathering-deadline-last-day')}
              navigationLabel={translate('gathering-deadline-last-day-months')}
              displayFormat={{ weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }}
            />
          </div>
        </div>
        <FieldDescription id={`${id}-${name}-hint`}>{translate('gathering-deadline-hint')}</FieldDescription>
        {chosenFirstDay && chosenDeadline ? lastDaySentence(lastDayToAnswer(chosenFirstDay, chosenDeadline)) : null}
        <FieldError id={`${id}-${name}-error`} errors={errors[name] ? [{ message: errors[name].message }] : []} />
      </FieldSet>
    )
  }

  return (
    <Section>
      <form noValidate onSubmit={submit(false)}>
        <fieldset disabled={isSubmitting} className="contents">
          <FieldGroup>
            <div role="status" className={saved ? undefined : 'sr-only'}>
              {saved && <Alert variant="success">{savedLine(saved)}</Alert>}
            </div>
            {((projects?.length ?? 0) > 0 || errors.projectIds !== undefined) && (
              <Controller
                control={form.control}
                name="projectIds"
                render={({ field: { value, onChange } }) => (
                  <ProjectsField
                    id={`${id}-projectIds`}
                    projects={projects ?? []}
                    gathering={gathering}
                    origin={origin}
                    value={value ?? []}
                    onChange={(projectIds) => {
                      setTickChanged(true)
                      onChange(projectIds)
                    }}
                    error={errors.projectIds?.message}
                    joinRefused={errors.projectIds?.type === joinRefusal}
                    preview={<ProjectsPreview ticked={value ?? []} projects={projects ?? []} gathering={gathering} lastDay={chosenLastDay} today={today} announce={tickChanged} />}
                  />
                )}
              />
            )}
            {field('title', translate('gathering-title'), <Input autoComplete="off" {...control('title')} />)}
            <Controller
              control={form.control}
              name="places"
              render={({ field: { value, onChange } }) => (
                <PlacesField ref={places} id={`${id}-places`} value={value} onChange={onChange} error={errors.places?.message} />
              )}
            />
            {field(
              'description',
              translate('gathering-description'),
              <Textarea rows={4} {...control('description')} />,
            )}
            <div className="grid gap-4 @field/field-group:grid-cols-2">
              {field('firstDay', translate('gathering-first-day'), day('firstDay'))}
              {field('lastDay', translate('gathering-last-day'), day('lastDay'))}
            </div>
            {chosenFirstDay && chosenLastDay && chosenLastDay >= chosenFirstDay && <DayStrip firstDay={chosenFirstDay} lastDay={chosenLastDay} />}
            {deadline()}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {translate('gathering-save')}
              </Button>
              {!gathering && (
                <Button type="button" variant="outline" disabled={isSubmitting} onClick={submit(true)}>
                  {translate('gathering-save-next')}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => (returnTo ? navigate({ to: '/projects/$projectId', params: { projectId: String(returnTo) } }) : navigate({ to: '/gatherings' }))}
              >
                {translate('member-cancel')}
              </Button>
            </div>
            <div role="alert">{refusal && <Alert variant="error">{refusal}</Alert>}</div>
          </FieldGroup>
        </fieldset>
      </form>
    </Section>
  )
}

/** The project of origin as the first usable list settles it once: kept when the list holds it, dropped when not. Keeps that list, so a project a later list drops still has its name. Undefined while no list has loaded. */
function originIn(projects: Project[] | undefined, project: number | undefined) {
  return projects && { project: projects.some((candidate) => candidate.id === project) ? project : undefined, firstList: projects }
}
