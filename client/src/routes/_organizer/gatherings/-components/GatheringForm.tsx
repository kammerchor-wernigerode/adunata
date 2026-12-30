import { useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { Link, useNavigate, useRouter, type LinkProps } from '@tanstack/react-router'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { useEffect, useId, useLayoutEffect, useRef, useState, type BaseSyntheticEvent, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldError as FormError, type FieldErrors, type FieldPath, type Resolver } from 'react-hook-form'
import {
  changeGathering,
  checkJoin,
  createGathering,
  getGetGatheringCountsQueryKey,
  getGetGatheringCountsQueryOptions,
  getGetGatheringQueryKey,
  type changeGatheringResponse,
  type checkJoinResponse,
  type createGatheringResponse,
  getListGatheringsQueryKey,
  getListProjectsQueryKey,
  getListProjectsQueryOptions,
  useGetGatheringCounts,
  useListProjects,
} from '@/api/generated/api'
import type { Gathering, GatheringInput, JoinCheck, MembersToTell, Project, ValidationErrors } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { AlertRegion } from '@/components/AlertRegion'
import { DatePicker } from '@/components/DatePicker'
import { DayStrip } from '@/components/DayStrip'
import { LoadFailed } from '@/components/LoadFailed'
import { NarrowColumn } from '@/components/NarrowColumn'
import { Section } from '@/components/Section'
import { TwoGroups } from '@/components/TwoGroups'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChoice } from '@/components/ui/radio-group-choice'
import { Textarea } from '@/components/ui/textarea'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { instanceTimeZoneIn, useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { formatDay } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { availableData, failedToLoad, loadedData, statusOf } from '@/lib/source'
import { dayOf } from '@/lib/dayOrTime'
import { invitationCount } from '@/participation/invitationCount'
import { errorOfRefusal, messageOfAnswer, messageOfError, messageOfRefusal, noAnswer, signedOut } from '@/lib/refusal'
import { schemaResolver } from '@/lib/schemaCheck'
import { finished, orFallback } from '@/lib/succeeded'
import { ChangeMailQuestion } from './ChangeMailQuestion'
import { JoinCheckStep } from './JoinCheckStep'
import { PlacesField, type PlacesFieldHandle } from './PlacesField'
import { ProjectsField } from './ProjectsField'
import { ProjectsPreview } from './ProjectsPreview'
import { TimeZoneChoice, type ZoneName } from './TimeZoneChoice'
import { problemOf, timeProblems, type GatheringField, type GatheringProblem } from './gatheringProblems'
import { gatheringTexts } from './gatheringTexts'
import { gatheringSchema } from './gatheringSchema'
import { dayOfInput, emptyValues, inputOf, valuesOf, zonesOf, type GatheringValues, type TimesOnDays } from './gatheringValues'
import { deadlineDays, lastDayToAnswer, type DeadlineUnit } from './deadline'
import { useChangeMailQuestion } from './useChangeMailQuestion'

const fields: GatheringField[] = ['projectIds', 'title', 'places', 'description', 'firstDay', 'startTime', 'lastDay', 'endTime', 'startZone', 'endZone', 'responseDeadlineDays']
const zoneNames: ZoneName[] = ['startZone', 'endZone']

/** The open step "Check the change" with the values of the form it saves. */
type Step = { values: GatheringInput; check: JoinCheck; error?: Message }

type FormValues = GatheringValues & { responseDeadlineDays?: number | null }

type Destination = Pick<LinkProps, 'to' | 'params'>

type Props = {
  gathering?: Gathering
  project?: number
  openedFrom?: Destination
  /** Called when the step "Check the change" opens or closes, so the page hides its title while the step stands in its place. */
  onStepChange?: (open: boolean) => void
}

/** The form that creates a gathering or, given one, changes it. Opened from the page of a project, it starts with that project ticked and returns there. A changed gathering returns to the view it was opened from, otherwise to its page. A gathering with invited members that joins a project passes the step "Check the change" first. */
export function GatheringForm({ gathering, project, openedFrom, onStepChange }: Props) {
  const id = useId()
  const joinSaveId = `${id}-join-save`
  const translate = useTranslate()
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { locale } = useLocale()
  const [refusal, setRefusal] = useState<Message>()
  const [saved, setSaved] = useState<Gathering>()
  const [previousFirstDay, setPreviousFirstDay] = useState<string>()
  const [step, setStep] = useState<Step>()
  const { ask, dialog } = useChangeMailQuestion()
  const places = useRef<PlacesFieldHandle>(null)
  const formPath = useRef('')
  const projectsQuery = useListProjects()
  const projectsFailed = useFailedToLoad()(projectsQuery)
  const projects = availableData(projectsQuery)
  const countsQuery = useGetGatheringCounts(gathering?.id ?? 0, { query: { enabled: gathering !== undefined } })
  const counts = failedToLoad(countsQuery) ? undefined : loadedData(countsQuery)
  const invited = gathering ? counts && invitationCount(counts) : 0
  const originNow = originIn(projects, project)
  const originOpen = projectsFailed && project !== undefined && originNow?.project === undefined
  const [settledOrigin, setSettledOrigin] = useState(originOpen ? undefined : originNow)
  if (settledOrigin === undefined && originNow !== undefined && !originOpen) {
    setSettledOrigin(originNow)
    if (project !== undefined) setRefusal(undefined)
  }
  const origin = settledOrigin?.project
  const returnTo = settledOrigin ? origin : project
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [enteredAmount, setEnteredAmount] = useState(gathering?.responseDeadlineDays ? String(gathering.responseDeadlineDays) : '')
  const [enteredUnit, setEnteredUnit] = useState<DeadlineUnit>('days')
  const [lateDay, setLateDay] = useState('')
  const checkValues = schemaResolver<FormValues>(gatheringSchema(today, gathering, timeProblemsNow))
  const checkForm: Resolver<FormValues> = (values, context, options) => {
    const { amount, unit } = deadlineBefore(values.firstDay)
    const days = deadlineDays(amount, unit)
    const responseDeadlineDays = days === null ? null : Math.min(days ?? 0, Number.MAX_SAFE_INTEGER)
    return checkValues({ ...values, places: places.current?.entered() ?? values.places, responseDeadlineDays }, context, options)
  }
  const form = useForm<FormValues>({
    resolver: checkForm,
    shouldFocusError: false,
    defaultValues: gathering ? valuesOf(gathering) : emptyValues(origin ? [origin] : []),
  })
  const { errors } = form.formState
  const projectsMissing = projectsFailed && (projects === undefined || settledOrigin === undefined || errors.projectIds !== undefined)
  const { action, pending, submit: run } = useSubmission()
  const focusAfterSave = useFocusAfterSave(pending)
  const chosenFirstDay = useWatch({ control: form.control, name: 'firstDay' })
  const chosenLastDay = useWatch({ control: form.control, name: 'lastDay' })
  const [startTime, endTime, startZone, endZone] = useWatch({ control: form.control, name: ['startTime', 'endTime', 'startZone', 'endZone'] })
  const { startZone: storedStart, endZone: storedEnd } = form.formState.defaultValues ?? {}
  const storedZones = gathering && storedStart && storedEnd ? { start: storedStart, end: storedEnd } : undefined
  const timed = startTime !== '' || endTime !== ''
  const instance = useInstanceTimeZone(timed || storedZones !== undefined)
  const [chosenOtherZones, setChosenOtherZones] = useState<boolean>()
  const savedSpan = useGatheringSpan(saved)
  const [tickChanged, setTickChanged] = useState(false)
  if (tickChanged && invited === undefined) setTickChanged(false)
  const { amount: deadlineAmount, unit: deadlineUnit, refusedDay } = deadlineBefore(chosenFirstDay)
  const recheck = useRef<GatheringField[]>([])
  const [refusedOnSave, setRefusedOnSave] = useState<string[]>([])
  const storedFirstDay = gathering && dayOf(gathering.start)
  const clearedFirstDay = useRef('')
  const chosenDeadline = deadlineDays(deadlineAmount, deadlineUnit)
  const originApplied = useRef(gathering !== undefined || origin !== undefined)

  useLayoutEffect(() => {
    if (originApplied.current || origin === undefined) return
    originApplied.current = true
    form.setValue('projectIds', [origin])
  }, [origin, form])

  useEffect(() => {
    const names = recheck.current
    if (names.length === 0) return
    recheck.current = []
    void form.trigger(names)
  })

  useEffect(() => {
    formPath.current = router.latestLocation.pathname
    return () => {
      formPath.current = ''
    }
  }, [router])

  useEffect(() => {
    if (saved && !pending) form.setFocus('title')
  }, [saved, pending, form])

  function showStep(next: Step | undefined) {
    setStep(next)
    onStepChange?.(next !== undefined)
  }

  function saveOrRefuse(addAnother: boolean) {
    return async (values: FormValues): Promise<Outcome> => {
      setSaved(undefined)
      if (refusedDay) {
        focusAfterSave.focus(`${id}-responseDeadlineDays-day`)
        return true
      }
      const instanceTimeZone = values.startTime ? await instanceTimeZoneToSend() : ''
      if (instanceTimeZone === undefined) return true
      const zones = zonesToSend(values, instanceTimeZone)
      const problems = timeProblems(values, zones, { start: false, end: false })
      const input = { ...inputOf(values, zones), responseDeadlineDays: values.responseDeadlineDays }
      if (problems.length > 0) refuseFields(values.projectIds, problems)
      else if (!(await finished(() => saveWithTicks(input, addAnother)))) {
        await shownLongEnough()
        refuseWith(noAnswer)
      }
      return true
    }
  }

  function zonesToSend(values: TimesOnDays, instanceTimeZone: string) {
    return zonesOf(values, usesOtherZones(instanceTimeZone), instanceTimeZone)
  }

  function timeProblemsNow(values: TimesOnDays) {
    return timeProblems(values, zonesToSend(values, instance.timeZone ?? ''), { start: isHalfTyped('startTime'), end: isHalfTyped('endTime') })
  }

  async function instanceTimeZoneToSend() {
    const settings = await usableData(instance.query)
    const timeZone = instanceTimeZoneIn(settings)
    if (settings !== undefined && timeZone === undefined) refuseWith(noAnswer)
    return timeZone
  }

  function usesOtherZones(instanceTimeZone: string) {
    return chosenOtherZones ?? (storedZones !== undefined && (storedZones.start !== instanceTimeZone || storedZones.end !== instanceTimeZone))
  }

  function isHalfTyped(name: 'startTime' | 'endTime') {
    return document.querySelector<HTMLInputElement>(`#${CSS.escape(`${id}-${name}`)}`)?.validity.badInput === true
  }

  function focusFirstRefused(refused: FieldErrors<FormValues>) {
    setSaved(undefined)
    setRefusedOnSave(Object.keys(refused))
    const first = fields.find((name) => refused[name])
    if (first) focusAfterSave.focus(`${id}-${first}`)
  }

  function deadlineBefore(firstDay: string): { amount: string; unit: DeadlineUnit; refusedDay: string } {
    const lateDayFits = lateDay !== '' && firstDay !== '' && lateDay <= lastDayToAnswer(firstDay, 1)
    return lateDayFits ? { amount: daysBetween(lateDay, firstDay), unit: 'days', refusedDay: '' } : { amount: enteredAmount, unit: enteredUnit, refusedDay: lateDay }
  }

  async function saveWithTicks(values: GatheringInput, addAnother: boolean) {
    const projectIds = await ticksToSend(values.projectIds ?? [])
    if (projectIds === undefined) return
    const invitations = await invitationsBeforeSave()
    if (invitations !== undefined) await save({ ...values, projectIds }, addAnother, invitations > 0)
  }

  /** The ticks to save. A new gathering from a project waits for a list of projects that still loads and adds the project of origin when that list holds it. Undefined when the form was left, when the session ended or when no usable list came, which names the failure and loads the list again. */
  async function ticksToSend(ticked: number[]) {
    if (gathering || project === undefined || settledOrigin !== undefined) return ticked
    const list = await usableData(projectsQuery)
    if (list === undefined) return undefined
    const holdsOrigin = list.some((candidate) => candidate.id === project)
    return !holdsOrigin || ticked.includes(project) ? ticked : [...ticked, project]
  }

  async function invitationsBeforeSave() {
    if (!gathering) return 0
    const current = await usableData(countsQuery, { id: 'error-gathering-gone' })
    return current && invitationCount(current)
  }

  async function usableData<R extends { status: number; data: unknown }>(query: UseQueryResult<R, unknown>, gone = noAnswer) {
    const answer = query.isFetching ? await query.refetch({ cancelRefetch: false }) : query
    if (wasLeft() || statusOf(answer.data) === 401) return undefined
    const data = failedToLoad(answer) ? undefined : loadedData(answer)
    if (data === undefined) {
      refuseWith(statusOf(answer.data) === 404 ? gone : noAnswer)
      void query.refetch()
    }
    return data
  }

  function wasLeft() {
    return router.latestLocation.pathname !== formPath.current
  }

  function refuseWith(reason: Message) {
    if (reason === signedOut) return
    setRefusal(reason)
    focusAfterSave.focusPressed()
  }

  function submit(addAnother: boolean) {
    return (event?: BaseSyntheticEvent) => {
      if (wasLeft()) return event?.preventDefault()
      const pressedId = addAnother ? `${id}-save-next` : `${id}-save`
      focusAfterSave.press(pressedId)
      setRefusal(undefined)
      setRefusedOnSave([])
      places.current?.commit()
      return form.handleSubmit((values) => run(() => saveOrRefuse(addAnother)(values), pressedId), focusFirstRefused)(event)
    }
  }

  async function save(values: GatheringInput, addAnother: boolean, membersInvited: boolean) {
    if (membersInvited && joins(values)) return openStep(values)
    const result = gathering ? await changeGathering(gathering.id, values) : await createGathering(values)
    await shownLongEnough()
    return actOnSave(result, values, addAnother)
  }

  async function actOnSave(result: changeGatheringResponse | createGatheringResponse, values: GatheringInput, addAnother: boolean): Promise<void> {
    if (result.status === 409) return askAboutMail(values, result.data, `${id}-save`, (answer) => refusingWithoutAnswer(() => actOnSave(answer, values, addAnother)))
    if (result.status === 422 && refusedAsChanged(result.data)) {
      await refreshCounts()
      return openStep(values, { id: 'join-check-changed', args: { title: values.title } })
    }
    return settle(result, values, addAnother, false)
  }

  function askAboutMail(values: GatheringInput, mail: MembersToTell, originId: string, proceed: (answer: changeGatheringResponse) => Promise<unknown>) {
    if (!gathering || wasLeft()) return
    const lockedAfterRefusal = (answer: changeGatheringResponse) =>
      answer.status === 422 ? run(() => proceed(answer).then(() => true as const), originId) : proceed(answer)
    ask({ gatheringId: gathering.id, values, mail, originId, proceed: lockedAfterRefusal })
  }

  async function refusingWithoutAnswer(act: () => Promise<unknown>) {
    if (!(await finished(act))) refuseWith(noAnswer)
  }

  async function refreshCounts() {
    if (gathering) await queryClient.invalidateQueries({ queryKey: getGetGatheringCountsQueryKey(gathering.id) })
  }

  function joins(values: GatheringInput) {
    return (values.projectIds ?? []).some((projectId) => !(gathering?.projectIds ?? []).includes(projectId))
  }

  /** Checks the join and opens the step "Check the change" with the given error, or saves at once when it changes nothing for any member. */
  async function openStep(values: GatheringInput, error?: Message) {
    if (!gathering || wasLeft()) return
    const result = await checkJoin(gathering.id, { projectIds: values.projectIds ?? [], firstDay: dayOfInput(values.start), lastDay: dayOfInput(values.end) })
    await shownLongEnough()
    if (result.status !== 200) return refuse(result, values)
    const check = result.data
    const changesNobody = check.projects.every((joined) => joined.entering === 0 && joined.asked === 0 && joined.fromLineUp === 0)
    if (!changesNobody) return showStep({ values, check, error })
    if (wasLeft()) return
    const confirmed = { ...values, joinConfirmation: check.confirmation }
    const answer = await changeGathering(gathering.id, confirmed)
    await shownLongEnough()
    return actOnConfirmedSave(answer, values, confirmed)
  }

  async function actOnConfirmedSave(answer: changeGatheringResponse, values: GatheringInput, confirmed: GatheringInput): Promise<void> {
    if (answer.status === 409) return askAboutMail(confirmed, answer.data, `${id}-save`, (decided) => refusingWithoutAnswer(() => actOnConfirmedSave(decided, values, confirmed)))
    if (answer.status === 422 && refusedAsChanged(answer.data)) {
      await refreshCounts()
      return checkAgain(values)
    }
    return settle(answer, values, false, false)
  }

  /** Saves the change confirmed in the step. Once the server took the save, nothing that follows reopens the step, so a second click never saves without the join. */
  async function saveFromStep(): Promise<Outcome> {
    if (!gathering || !step || wasLeft()) return true
    const confirmed = { ...step.values, joinConfirmation: step.check.confirmation }
    showStep({ ...step, error: undefined })
    const result = await orFallback<changeGatheringResponse | undefined>(() => changeGathering(gathering.id, confirmed), undefined)
    await shownLongEnough()
    if (result?.status === 409) askAboutMail(confirmed, result.data, joinSaveId, (answer) => actOnSaveFromStep(answer, step))
    else await actOnSaveFromStep(result, step)
    return true
  }

  async function actOnSaveFromStep(result: changeGatheringResponse | undefined, from: Step) {
    const { values } = from
    if (result?.status === 200) {
      if (!(await finished(() => settle(result, values, false, true)))) failAfterSave()
      return
    }
    const done = await finished(async () => {
      if (result?.status === 422 && refusedAsChanged(result.data)) {
        await refreshCounts()
        return checkAgain(values, joinSaveId)
      }
      if (result?.status === 401) return
      if (result?.status === 422) {
        showStep(undefined)
        return settle(result, values, false, true)
      }
      return failInStep(from, result && messageOfAnswer(result, gatheringTexts))
    })
    if (!done) {
      await shownLongEnough()
      failInStep(from)
    }
  }

  function failInStep(shown: Step, error = noAnswer) {
    focusAfterSave.focus(joinSaveId)
    showStep({ ...shown, error })
  }

  function failAfterSave() {
    showStep(undefined)
    setRefusal({ id: 'error-after-save' })
    focusAfterSave.focus(`${id}-save`)
  }

  /** Loads the check again after the outcome changed, and names the change in the open step. */
  async function checkAgain(values: GatheringInput, focusAfterCheck?: string) {
    if (!gathering) return
    if (wasLeft()) return showStep(undefined)
    const result = await checkJoin(gathering.id, { projectIds: values.projectIds ?? [], firstDay: dayOfInput(values.start), lastDay: dayOfInput(values.end) })
    await shownLongEnough()
    if (result.status === 200) {
      if (focusAfterCheck !== undefined) focusAfterSave.focus(focusAfterCheck)
      return showStep({ values, check: result.data, error: { id: 'join-check-changed', args: { title: values.title } } })
    }
    showStep(undefined)
    return refuse(result, values)
  }

  function backToForm() {
    focusAfterSave.press(`${id}-save`)
    focusAfterSave.focusPressed()
    showStep(undefined)
  }

  /** Acts on a refused check of the join as on a refused "Save". */
  async function refuse(result: checkJoinResponse, values: GatheringInput) {
    if (result.status !== 422) return refuseWith(messageOfAnswer(result, gatheringTexts))
    return refuseInput(values, result.data.errors)
  }

  async function settle(result: changeGatheringResponse | createGatheringResponse, values: GatheringInput, addAnother: boolean, fromStep: boolean) {
    if (result.status === 200 || result.status === 201) {
      await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
      await queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(result.data.id) })
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith('/api/projects/') })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(`/api/gatherings/${result.data.id}/`) })
      const { title, start, end } = result.data
      const savedGathering = { title, start, end }
      const returnsTo = !addAnother && returnTo !== undefined && result.data.projectIds.includes(returnTo) ? returnTo : undefined
      const invitations = returnsTo === undefined ? undefined : await invitationsAfterSave(result.data.id)
      if (wasLeft()) return showStoredOnReturn(result.data)
      if (addAnother) return startNext(result.data)
      if (returnsTo !== undefined) return navigate({ to: '/projects/$projectId', params: { projectId: String(returnsTo) }, state: { savedGathering: { ...savedGathering, invitationCount: invitations } } })
      return navigate({ ...destinationOf(result.data.id), state: openedFrom || fromStep ? { savedGathering } : undefined })
    }
    if (result.status !== 422) return refuseWith(messageOfAnswer(result, gatheringTexts))
    return refuseInput(values, result.data.errors)
  }

  async function invitationsAfterSave(gatheringId: number) {
    const answer = await orFallback(() => queryClient.fetchQuery(getGetGatheringCountsQueryOptions(gatheringId)), undefined)
    return answer?.status === 200 ? invitationCount(answer.data) : undefined
  }

  function destinationOf(gatheringId: number): Destination {
    return openedFrom ?? { to: '/gatherings/$gatheringId', params: { gatheringId: String(gatheringId) } }
  }

  function cancel() {
    if (gathering) return navigate(destinationOf(gathering.id))
    if (returnTo) return navigate({ to: '/projects/$projectId', params: { projectId: String(returnTo) } })
    return navigate({ to: '/gatherings' })
  }

  function showStoredOnReturn(stored: Gathering) {
    showStep(undefined)
    if (!gathering) return startNext(stored)
    form.reset(valuesOf(stored))
    setChosenOtherZones(undefined)
    return setSaved(stored)
  }

  /** Names each refused value at its field, or above the buttons when no field holds it, and moves the focus to the first refused field. */
  function refuseFields(ticked: number[], refused: GatheringProblem[]) {
    setRefusedOnSave(refused.map((error) => error.field))
    const projectErrors = refused.filter((error) => error.field === 'projectIds')
    if (projectErrors.length > 0) refuseProjects(ticked, projectErrors)
    if (refused.some((error) => zoneNames.some((name) => name === error.field))) setChosenOtherZones(true)
    for (const error of refused) {
      if (error.field === 'projectIds') continue
      if ((fields as readonly string[]).includes(error.field)) {
        form.setError(error.field as FieldPath<FormValues>, errorOfRefusal(error))
      } else {
        setRefusal(messageOfRefusal(error, gatheringTexts))
      }
    }
    const first = fields.find((name) => refused.some((error) => error.field === name))
    if (first) focusAfterSave.focus(first === 'projectIds' ? `${id}-projectIds-error` : `${id}-${first}`)
    else focusAfterSave.focusPressed()
  }

  function refuseInput({ projectIds, start, end }: GatheringInput, refused: ValidationErrors['errors']) {
    const zones = { start: start.timeZone ?? '', end: end.timeZone ?? '' }
    if (refused.length === 0) refuseWith(messageOfAnswer({ status: 422 }, gatheringTexts))
    else refuseFields(projectIds ?? [], refused.map((error) => problemOf(error, zones)))
  }

  /** Removes the ticks the server refused, names why at the field and keeps every other value. */
  function refuseProjects(ticked: number[], refused: GatheringProblem[]) {
    const deleted = refused.filter((error) => error.code === 'deleted').map((error) => Number(error.conflict))
    const joinRefused = refused.some((error) => error.code === 'cancelled')
    const kept = ticked.filter((projectId) => !deleted.includes(projectId) && (!joinRefused || (gathering?.projectIds ?? []).includes(projectId)))
    form.setValue('projectIds', kept)
    const known = [...(projects ?? []), ...cachedProjects(), ...(settledOrigin?.firstList ?? [])]
    const deletedNames = deleted.map((projectId) => known.find((candidate) => candidate.id === projectId)?.name ?? '')
    form.setError('projectIds', { type: 'server', message: refused[0]?.code, types: { cancelled: joinRefused, deletedNames } })
    setSettledOrigin((current) => {
      const settled = current ?? originIn(cachedProjects(), project)
      return settled?.project !== undefined && deleted.includes(settled.project) ? { ...settled, project: undefined } : current
    })
    if (deleted.length > 0) {
      void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
    }
    if (joinRefused && gathering) void queryClient.invalidateQueries({ queryKey: getGetGatheringQueryKey(gathering.id) })
  }

  function textOfError(name: GatheringField) {
    const message = messageOfError(name, errors[name] as FormError | undefined, gatheringTexts)
    return message && translate(message.id, message.args)
  }

  function textOfProjectsError() {
    const { cancelled, deletedNames } = errors.projectIds?.types ?? {}
    const names = Array.isArray(deletedNames) ? deletedNames : []
    const reasons = [...(cancelled ? [translate('error-projects-cancelled')] : []), ...names.map((name) => translate('error-project-deleted', { name }))]
    return reasons.length > 0 ? reasons.join(' ') : textOfError('projectIds')
  }

  /** The list of projects the cache holds now, which may be newer than the one this render saw. */
  function cachedProjects() {
    const cached = queryClient.getQueryData(getListProjectsQueryOptions().queryKey)
    return cached?.status === 200 ? cached.data : []
  }

  function startNext(stored: Gathering) {
    changeDeadline(deadlineAmount, deadlineUnit)
    form.reset({ ...form.getValues(), title: stored.title, places: stored.places, description: stored.description ?? '', firstDay: '', lastDay: '', projectIds: stored.projectIds })
    setPreviousFirstDay(dayOf(stored.start))
    setSaved(stored)
  }

  function savedLine(stored: Gathering) {
    const marker = '\u0000'
    const [before, after] = translate('gathering-saved', {
      title: marker,
      span: savedSpan,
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

  function field(name: keyof GatheringValues, label: string, input: ReactNode) {
    return (
      <Field data-invalid={errors[name] ? true : undefined}>
        <FieldLabel id={`${id}-${name}-label`} htmlFor={`${id}-${name}`}>
          {label}
        </FieldLabel>
        {input}
        <FieldError id={`${id}-${name}-error`} errors={errors[name] ? [{ message: textOfError(name) }] : []} />
      </Field>
    )
  }

  function isRefused(name: GatheringField) {
    return refusedOnSave.includes(name) || errors[name] !== undefined
  }

  function recheckRefused(...names: GatheringField[]) {
    const refused = names.filter(isRefused)
    if (refused.length > 0) void form.trigger(refused)
  }

  function recheckEmptied(name: 'startTime' | 'endTime') {
    if (errors[name] && !form.getValues(name) && !isHalfTyped(name)) void form.trigger(name)
  }

  function changeZones(zones: Partial<Record<ZoneName, string>>) {
    for (const name of zoneNames) {
      const timeZone = zones[name]
      if (timeZone === undefined) continue
      form.setValue(name, timeZone)
      form.clearErrors(name)
    }
    recheckRefused('endTime')
  }

  function dayAndTime(dayName: 'firstDay' | 'lastDay', dayLabel: string, timeName: 'startTime' | 'endTime', timeLabel: string) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-4">
          <Field data-invalid={errors[dayName] ? true : undefined} className="min-w-0 flex-[2_1_12rem]">
            <FieldLabel id={`${id}-${dayName}-label`} htmlFor={`${id}-${dayName}`}>
              {dayLabel}
            </FieldLabel>
            {day(dayName)}
          </Field>
          <Field data-invalid={errors[timeName] ? true : undefined} className="min-w-0 flex-[1_1_7rem]">
            <FieldLabel htmlFor={`${id}-${timeName}`}>{timeLabel}</FieldLabel>
            <Input
              id={`${id}-${timeName}`}
              type="time"
              className="appearance-none [&::-webkit-calendar-picker-indicator]:hidden"
              {...form.register(timeName, { onChange: () => recheckRefused('startTime', 'endTime') })}
              onKeyUp={() => recheckEmptied(timeName)}
              aria-required={form.getValues(timeName === 'startTime' ? 'endTime' : 'startTime') ? true : undefined}
              aria-invalid={errors[timeName] ? true : undefined}
              aria-describedby={[errors[timeName] ? `${id}-${timeName}-error` : '', `${id}-times-hint`].filter(Boolean).join(' ')}
            />
          </Field>
        </div>
        {[dayName, timeName].map((name) => (
          <FieldError key={name} id={`${id}-${name}-error`} errors={errors[name] ? [{ message: textOfError(name) }] : []} />
        ))}
      </div>
    )
  }

  function timeZones() {
    if (!timed || instance.timeZone === undefined) return null
    return (
      <TimeZoneChoice
        id={id}
        instanceTimeZone={instance.timeZone}
        otherZones={usesOtherZones(instance.timeZone)}
        onOtherZones={(otherZones) => {
          if (isRefused('endTime')) recheck.current.push('endTime')
          setChosenOtherZones(otherZones)
        }}
        start={{ value: startZone || instance.timeZone, stored: storedZones?.start, wallClock: `${chosenFirstDay || today}T${startTime || '12:00'}`, error: textOfError('startZone') }}
        end={{ value: endZone || instance.timeZone, stored: storedZones?.end, wallClock: `${chosenLastDay || today}T${endTime || '12:00'}`, error: textOfError('endZone') }}
        onChange={changeZones}
      />
    )
  }

  function moveLastDay(firstDay: string) {
    const { firstDay: current, lastDay } = form.getValues()
    const previous = current || clearedFirstDay.current
    clearedFirstDay.current = previous
    if (!firstDay || !previous || !lastDay) return
    const moved = addDays(parseISO(lastDay), differenceInCalendarDays(parseISO(firstDay), parseISO(previous)))
    form.setValue('lastDay', format(moved, 'yyyy-MM-dd'))
  }

  function changeDeadline(amount: string, unit: DeadlineUnit) {
    setEnteredAmount(amount)
    setEnteredUnit(unit)
    setLateDay('')
    if (form.formState.isSubmitted) recheck.current.push('responseDeadlineDays')
  }

  function chooseLastDayToAnswer(chosen: string) {
    if (chosen && chosen <= lastDayToAnswer(chosenFirstDay, 1)) {
      changeDeadline(daysBetween(chosen, chosenFirstDay), 'days')
    } else {
      changeDeadline('', deadlineUnit)
      setLateDay(chosen)
    }
  }

  function described(name: keyof GatheringValues) {
    return {
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    }
  }

  function control(name: keyof GatheringValues) {
    return { id: `${id}-${name}`, ...described(name), ...form.register(name) }
  }

  function day(name: 'firstDay' | 'lastDay') {
    return (
      <Controller
        control={form.control}
        name={name}
        rules={name === 'firstDay' ? { deps: ['lastDay', 'responseDeadlineDays'] } : undefined}
        render={({ field: { ref, value, onChange } }) => (
          <DatePicker
            aria-required="true"
            ref={ref}
            id={`${id}-${name}`}
            labelId={`${id}-${name}-label`}
            value={value}
            onChange={(chosen) => {
              if (name === 'firstDay') {
                moveLastDay(chosen)
              } else {
                clearedFirstDay.current = ''
              }
              onChange(chosen)
              recheckRefused('endTime')
            }}
            firstDay={name === 'firstDay' ? today : chosenFirstDay || undefined}
            storedDay={name === 'firstDay' ? storedFirstDay : undefined}
            openingDay={name === 'firstDay' ? previousFirstDay : undefined}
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

  function lastDaySentence(lastDay: string, days: number) {
    if (!lastDay) return null
    const marker = '\u0000'
    const [before, after] = translate(days === 1 ? 'gathering-deadline-ahead' : 'gathering-deadline-sentence', { day: marker }).split(marker)
    return (
      <p>
        {before}
        <strong>{formatDay(lastDay, locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
        {after}
      </p>
    )
  }

  function lateMessage(latest: string, noDayLeft: boolean) {
    if (noDayLeft) return translate('error-deadline-no-day-left')
    return translate('error-deadline-too-late', { day: formatDay(latest, locale, { day: 'numeric', month: 'long', year: 'numeric' }) })
  }

  function deadline() {
    const name = 'responseDeadlineDays'
    const lastDay = chosenFirstDay ? lastDayToAnswer(chosenFirstDay, 1) : undefined
    const noDayLeft = !lastDay || lastDay < today
    const tooLate = refusedDay && lastDay ? lateMessage(lastDay, noDayLeft) : undefined
    const refused = textOfError(name) ?? tooLate
    return (
      <FieldSet data-invalid={refused ? true : undefined} className="min-w-0">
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
            onChange={(event) => changeDeadline(event.target.value, deadlineUnit)}
            aria-invalid={errors[name] ? true : undefined}
            aria-describedby={[`${id}-${name}-question`, `${id}-${name}-hint`, errors[name] ? `${id}-${name}-error` : ''].filter(Boolean).join(' ')}
          />
          <RadioGroup
            variant="choice"
            className="w-auto min-w-0 flex-1 basis-48"
            value={deadlineUnit}
            onValueChange={(value) => (refusedDay ? setEnteredUnit(value as DeadlineUnit) : changeDeadline(deadlineAmount, value as DeadlineUnit))}
            aria-label={translate('gathering-deadline-unit')}
          >
            <RadioGroupChoice value="days" className="py-2">{translate('gathering-deadline-days')}</RadioGroupChoice>
            <RadioGroupChoice value="weeks" className="py-2">{translate('gathering-deadline-weeks')}</RadioGroupChoice>
          </RadioGroup>
          <FieldLabel id={`${id}-${name}-day-label`} htmlFor={`${id}-${name}-day`} className="sr-only">
            {translate('gathering-deadline-last-day')}
          </FieldLabel>
          <div className="min-w-0 flex-1 basis-56">
            <DatePicker
              id={`${id}-${name}-day`}
              labelId={`${id}-${name}-day-label`}
              value={chosenFirstDay && chosenDeadline ? lastDayToAnswer(chosenFirstDay, chosenDeadline) : refusedDay}
              onChange={chooseLastDayToAnswer}
              aria-invalid={tooLate ? true : undefined}
              aria-describedby={tooLate ? `${id}-${name}-error` : undefined}
              firstDay={noDayLeft ? undefined : today}
              lastDay={noDayLeft ? undefined : lastDay}
              storedDay={gathering?.lastDayToAnswer}
              disabled={noDayLeft && !tooLate}
              className="h-auto min-h-11 w-full justify-between border-input py-2 text-left font-normal whitespace-normal"
              gridLabel={translate('gathering-deadline-last-day')}
              navigationLabel={translate('gathering-deadline-last-day-months')}
              displayFormat={{ weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }}
            />
          </div>
        </div>
        <FieldDescription id={`${id}-${name}-hint`}>{translate('gathering-deadline-hint')}</FieldDescription>
        {chosenFirstDay && chosenDeadline ? lastDaySentence(lastDayToAnswer(chosenFirstDay, chosenDeadline), chosenDeadline) : null}
        <FieldError id={`${id}-${name}-error`} errors={refused ? [{ message: refused }] : []} />
      </FieldSet>
    )
  }

  return (
    <>
      <NarrowColumn hidden={step !== undefined}>
        <Section>
          <form noValidate onSubmit={submit(false)}>
            <FieldGroup>
              <TwoGroups
                pair="insideCard"
                rightFirst
                right={
                  <>
                    <div role="status" className={saved ? undefined : 'sr-only'}>
                      {saved && <Alert variant="success">{savedLine(saved)}</Alert>}
                    </div>
                    <AlertRegion className="sr-only">{projectsMissing && `${translate('projects-field')}: ${translate('error-unexpected')}`}</AlertRegion>
                    {(projectsMissing || (projects?.length ?? 0) > 0 || errors.projectIds !== undefined) && (
                      <Controller
                        control={form.control}
                        name="projectIds"
                        render={({ field: { value, onChange } }) => (
                          <ProjectsField
                            id={`${id}-projectIds`}
                            projects={projectsMissing ? [] : (projects ?? [])}
                            disabled={pending}
                            gathering={gathering}
                            origin={origin}
                            value={value}
                            onChange={(projectIds) => {
                              setTickChanged(true)
                              onChange(projectIds)
                            }}
                            error={textOfProjectsError()}
                            failure={projectsMissing && <LoadFailed retry={projectsQuery.refetch} focusAfterwards={`${id}-projectIds-legend`} announcedElsewhere />}
                            preview={!projectsMissing && <ProjectsPreview ticked={value} projects={projects ?? []} gathering={gathering} invited={invited} lastDay={chosenLastDay} today={today} announce={tickChanged} />}
                          />
                        )}
                      />
                    )}
                  </>
                }
                left={
                  <>
                    <fieldset disabled={pending} className="contents">
                      {field('title', translate('gathering-title'), <Input autoComplete="off" aria-required="true" {...control('title')} />)}
                      <Controller
                        control={form.control}
                        name="places"
                        render={({ field: { value, onChange } }) => (
                          <PlacesField ref={places} id={`${id}-places`} value={value} onChange={onChange} error={textOfError('places')} />
                        )}
                      />
                      {field(
                        'description',
                        translate('gathering-description'),
                        <Textarea rows={4} {...control('description')} />,
                      )}
                      {dayAndTime('firstDay', translate('gathering-first-day'), 'startTime', translate('gathering-start-time'))}
                      {dayAndTime('lastDay', translate('gathering-last-day'), 'endTime', translate('gathering-end-time'))}
                      <FieldDescription id={`${id}-times-hint`}>{translate('gathering-times-hint')}</FieldDescription>
                      {timeZones()}
                      {chosenFirstDay && chosenLastDay && chosenLastDay >= chosenFirstDay && <DayStrip firstDay={chosenFirstDay} lastDay={chosenLastDay} />}
                      {deadline()}
                    </fieldset>
                    <div className="flex flex-wrap gap-3">
                      <ActionButton id={`${id}-save`} action={action} runningText="running-save" type="submit">
                        {translate('gathering-save')}
                      </ActionButton>
                      {!gathering && (
                        <ActionButton id={`${id}-save-next`} action={action} runningText="running-save" type="button" variant="outline" onClick={submit(true)}>
                          {translate('gathering-save-next')}
                        </ActionButton>
                      )}
                      <Button type="button" variant="outline" disabled={pending} onClick={cancel}>
                        {translate('member-cancel')}
                      </Button>
                    </div>
                    <div role="alert">{refusal && <Alert variant="error">{translate(refusal.id, refusal.args)}</Alert>}</div>
                  </>
                }
              />
            </FieldGroup>
          </form>
        </Section>
      </NarrowColumn>
      {step && gathering && (
        <JoinCheckStep
          title={step.values.title}
          check={step.check}
          order={(projects ?? []).map((candidate) => candidate.id)}
          error={step.error}
          action={action}
          saveId={joinSaveId}
          onSave={() => void run(saveFromStep, joinSaveId)}
          onBack={backToForm}
        />
      )}
      {dialog && <ChangeMailQuestion {...dialog} />}
    </>
  )
}

function daysBetween(day: string, firstDay: string) {
  return String(differenceInCalendarDays(parseISO(firstDay), parseISO(day)))
}

/** Whether the server refused the ticks because the outcome of the join changed since it was checked. */
function refusedAsChanged({ errors }: ValidationErrors) {
  return errors.some((error) => error.field === 'projectIds' && error.code === 'changed')
}

/** The project of origin as the first usable list settles it once: kept when the list holds it, dropped when not. Keeps that list, so a project a later list drops still has its name. Undefined while no list has loaded. */
function originIn(projects: Project[] | undefined, project: number | undefined) {
  return projects && { project: projects.some((candidate) => candidate.id === project) ? project : undefined, firstList: projects }
}
