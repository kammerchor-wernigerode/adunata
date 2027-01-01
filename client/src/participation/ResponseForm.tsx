import { addDays } from 'date-fns'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnswerBody, answerBodyBedCountMax, answerBodyBedCountMin, answerBodyCommentMax, answerBodyFreeSeatsMax, answerBodyFreeSeatsMin } from '@/api/generated/api.zod'
import type { Beds, FieldError as ServerFieldError, ResponseStatus as Status, ResponseValues, ZonedTime } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { DatePicker } from '@/components/DatePicker'
import { DayLabels } from '@/components/DayLabels'
import { FailureAlert } from '@/components/FailureAlert'
import { PresenceBar } from '@/participation/PresenceBar'
import { StatusSign } from '@/participation/StatusSign'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChoice } from '@/components/ui/radio-group-choice'
import { Textarea } from '@/components/ui/textarea'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { dayCount, formatDay, formatPeriod, formatTimes, wallClock } from '@/l10n/dates'
import { withProbable } from '@/l10n/probable'
import { useLocale, useTranslate, type Message, type Translate } from '@/l10n/translate'
import { clockOf } from '@/lib/dayOrTime'
import { trimmed } from '@/lib/invisibleCharacter'
import { messageOfAnswer, messageOfRefusal, noAnswer, signedOut } from '@/lib/refusal'
import { refusalsOf } from '@/lib/schemaCheck'
import { orFallback } from '@/lib/succeeded'
import { cn } from '@/lib/utils'
import { orderText, responseTexts } from '@/participation/responseTexts'

const formFields = ['status', 'arrival', 'departure', 'order', 'beds', 'bedCount', 'car', 'freeSeats', 'comment']
const focusTarget: Record<string, string> = { order: 'departure-time' }
const statuses: Status[] = ['accepted', 'tentative', 'declined']
const bedChoices: Beds[] = ['need', 'offer', 'none']
const carChoices = ['yes', 'no', 'ride'] as const
const ends = ['arrival', 'departure'] as const
const answerSign =
  'size-6 border-input bg-card text-foreground group-data-checked/choice:border-primary group-data-checked/choice:bg-primary group-data-checked/choice:text-primary-foreground group-aria-pressed/button:border-primary group-aria-pressed/button:bg-primary group-aria-pressed/button:text-primary-foreground'

type Car = (typeof carChoices)[number]
type End = (typeof ends)[number]

export type SaveResult = { status: 'saved'; values: ResponseValues } | { status: 'invalid'; errors: ServerFieldError[] } | { status: 'failed'; failure: Message }

type ServerRefusal = { values: ResponseValues; errors: ServerFieldError[] }

type Moment = {
  day: string
  time: string
}

function moment(value: string | null | undefined): Moment | null {
  if (!value) return null
  const [day = '', time = ''] = value.split('T')
  return { day, time }
}

function liesOnAStep({ time }: Moment): boolean {
  return time === '' || /:(?:00|30)$/.test(time)
}

function combined({ day, time }: Moment): string | null {
  return day && time ? `${day}T${time}` : null
}

const carAnswers: Record<Car, ResponseValues['car']> = { yes: 'drive', no: 'none', ride: 'ride' }

function carChoice(car: ResponseValues['car']): Car | '' {
  return carChoices.find((choice) => carAnswers[choice] === car) ?? ''
}

type Times = { start: ZonedTime; end: ZonedTime; instanceTimeZone?: string; timeZonePending?: boolean }

function proposedClocks(start: string, end: string): Record<End, string> {
  const [startHour = '', startMinute = ''] = start.split(':')
  const [endHour = '', endMinute = ''] = end.split(':')
  const arrival = `${startHour}:${startMinute < '30' ? '00' : '30'}`
  if (endMinute === '00') return { arrival, departure: end }
  if (endMinute <= '30' || endHour === '23') return { arrival, departure: `${endHour}:30` }
  return { arrival, departure: `${String(Number(endHour) + 1).padStart(2, '0')}:00` }
}

function defaultMoments(firstDay: string, lastDay: string, oneDay: boolean, times?: Times): Record<End, Moment> {
  const proposed = times && proposedClocks(clockOf(times.start), clockOf(times.end))
  if (proposed && `${firstDay}T${proposed.arrival}` < `${lastDay}T${proposed.departure}`) {
    return { arrival: { day: firstDay, time: proposed.arrival }, departure: { day: lastDay, time: proposed.departure } }
  }
  return {
    arrival: { day: firstDay, time: oneDay ? '10:00' : '18:00' },
    departure: { day: lastDay, time: oneDay ? '18:00' : '15:00' },
  }
}

/** The second line of "the whole time": the weekdays of the gathering, or its dates from 8 days on, because weekdays then repeat. */
function wholeSpan(firstDay: string, lastDay: string, days: number, locale: string, translate: Translate): string {
  const weekday = { weekday: 'long' } as const
  if (days === 1) return formatDay(firstDay, locale, weekday)
  if (days <= 7) return translate('overview-period', { arrival: formatDay(firstDay, locale, weekday), departure: formatDay(lastDay, locale, weekday) })
  const sameMonth = firstDay.slice(0, 7) === lastDay.slice(0, 7)
  return translate('overview-period', {
    arrival: formatDay(firstDay, locale, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' }),
    departure: formatDay(lastDay, locale, { day: 'numeric', month: 'long' }),
  })
}

/** The questions of a response in their order: status, then for those who come the period, beds with their count and car with its free seats, and the comment. Without a stored status nothing is chosen and only the first question shows. With `declineOnly` a single button "I decline" replaces the status and reveals the comment. With `inCard` the form sits in a card that shows its own heading: the question names the status choice without a visible heading, the options of the status stand one below the other below about 19rem, and the sentence on visibility stands above the save button once a status is chosen. `focusChosen` puts the focus on the stored status when the form opens. With `onSaved` the caller shows the saved response, otherwise the form states it below the save button. `onAnswer` tells the caller that the person has started to answer. */
export function ResponseForm({
  question,
  intro,
  visibility,
  changeable,
  firstDay,
  lastDay,
  daysProbable,
  times,
  initial,
  saveNotice,
  declineOnly = false,
  focusQuestion = false,
  inCard = false,
  focusChosen = false,
  outOfDate = false,
  onSave,
  onSaved,
  onAnswer,
}: {
  question: string
  intro?: ReactNode
  visibility?: string
  changeable?: string
  firstDay: string
  lastDay: string
  daysProbable: boolean
  times?: Times
  initial: ResponseValues | null | undefined
  saveNotice?: string
  declineOnly?: boolean
  focusQuestion?: boolean
  inCard?: boolean
  focusChosen?: boolean
  outOfDate?: boolean
  onSave: (values: ResponseValues) => Promise<SaveResult>
  onSaved?: (values: ResponseValues) => void
  onAnswer?: () => void
}) {
  const id = useId()
  const translate = useTranslate()
  const { locale } = useLocale()
  const days = dayCount(firstDay, lastDay)
  const oneDay = days === 1
  const texts = responseTexts(oneDay)
  const fallback = defaultMoments(firstDay, lastDay, oneDay, times)
  const [status, setStatus] = useState<Status | ''>(declineOnly ? '' : (initial?.status ?? ''))
  const [stored] = useState<Record<End, Moment | null>>({ arrival: moment(initial?.arrival), departure: moment(initial?.departure) })
  const [entered, setEntered] = useState(stored)
  const [chosenPartial, setChosenPartial] = useState<boolean>()
  const wholeDetail = () => {
    if (!times) return wholeSpan(firstDay, lastDay, days, locale, translate)
    return times.timeZonePending ? undefined : formatTimes(times, 'compact', times.instanceTimeZone, translate)
  }
  const current = (end: End): Moment | null => {
    const value = entered[end]
    const leftOut = oneDay && value === stored[end] && value?.day !== firstDay
    if (!value || leftOut) return chosenPartial ? fallback[end] : null
    return oneDay ? { ...value, day: firstDay } : value
  }
  const stated: Record<End, Moment | null> = { arrival: current('arrival'), departure: current('departure') }
  const partial = chosenPartial ?? (stated.arrival !== null || stated.departure !== null)
  const [movedDay, setMovedDay] = useState('')
  const [beds, setBeds] = useState<Beds | ''>(initial?.beds ?? '')
  const [bedCount, setBedCount] = useState(initial?.bedCount ? String(initial.bedCount) : '')
  const [car, setCar] = useState<Car | ''>(carChoice(initial?.car))
  const [freeSeats, setFreeSeats] = useState(typeof initial?.freeSeats === 'number' ? String(initial.freeSeats) : '')
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [checked, setChecked] = useState<string[]>([])
  const [refusal, setRefusal] = useState<ServerRefusal>()
  const [failure, setFailure] = useState<Message>()
  const [saved, setSaved] = useState(false)
  const { action, pending, submit: run } = useSubmission()
  const focusAfterSave = useFocusAfterSave(pending)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const coming = status === 'accepted' || status === 'tentative'
  const shown = (end: End): Moment => stated[end] ?? fallback[end]
  const outside = (day = '') => day !== '' && (day < firstDay || day > lastDay)
  const anyOutside = ends.some((end) => outside(stated[end]?.day))
  const arrival = stated.arrival ? combined(stated.arrival) : null
  const departure = stated.departure ? combined(stated.departure) : null
  const endsTooEarly = coming && partial && !anyOutside && arrival !== null && departure !== null && departure <= arrival
  const showsWrongStep = checked.includes('departure') && !liesOnAStep(shown('departure'))
  const wrongOrder = endsTooEarly && !showsWrongStep

  useEffect(() => {
    if (focusQuestion) document.getElementById(`${id}-question`)?.focus()
  }, [focusQuestion, id])

  const chosenAtOpening = focusChosen && !declineOnly && initial ? `${id}-status-${initial.status}` : null
  useEffect(() => {
    if (chosenAtOpening) document.getElementById(chosenAtOpening)?.focus()
  }, [chosenAtOpening])

  function answer(next: Status | '') {
    setStatus(next)
    onAnswer?.()
  }

  function choosePartial(value: string) {
    setChosenPartial(value === 'partial')
    setMovedDay('')
  }

  function outsideMessage(): Message {
    const dayAndMonth = { day: 'numeric', month: 'long' } as const
    return {
      id: 'response-error-day-outside',
      args: {
        span: firstDay.slice(0, 7) === lastDay.slice(0, 7) ? 'sameMonth' : 'other',
        firstNumber: formatDay(firstDay, locale, { day: 'numeric' }),
        firstDay: formatDay(firstDay, locale, dayAndMonth),
        lastDay: formatDay(lastDay, locale, dayAndMonth),
      },
    }
  }

  function change(end: End, next: Moment) {
    const leave = shown('departure')
    if (end === 'arrival' && next.day && !outside(next.day) && leave.day && leave.day < next.day) {
      setEntered({ arrival: next, departure: { ...leave, day: next.day } })
      setMovedDay(next.day)
      return
    }
    setEntered({ ...entered, [end]: next })
    setMovedDay('')
  }

  function incomplete(): Record<string, Message> {
    const found: Record<string, Message> = {}
    if (!coming) return found
    if (partial) {
      for (const end of ends) {
        const value = stated[end]
        if (value && Boolean(value.day) !== Boolean(value.time)) found[end] = { id: oneDay ? 'response-error-time-required' : 'response-error-day-and-time' }
        else if (value && outside(value.day)) found[end] = outsideMessage()
        else if (value && !liesOnAStep(value)) found[end] = { id: 'response-error-time' }
      }
      if (wrongOrder) found.order = { id: orderText(oneDay) }
    }
    if (beds === '') found.beds = { id: 'response-error-beds' }
    if ((beds === 'need' || beds === 'offer') && !/^[1-9]\d*$/.test(bedCount.trim())) {
      found.bedCount = { id: 'response-error-bed-count' }
    }
    if (car === '') found.car = { id: 'response-error-car' }
    if (car === 'yes' && !/^\d+$/.test(freeSeats.trim())) found.freeSeats = { id: 'response-error-free-seats' }
    return found
  }

  function answers(given: Status): ResponseValues {
    const statedEnd = (end: End) => {
      const value = stated[end]
      return coming && partial && value ? combined(value) : null
    }
    return {
      status: given,
      arrival: statedEnd('arrival'),
      departure: statedEnd('departure'),
      beds: coming && beds !== '' ? beds : null,
      bedCount: coming && (beds === 'need' || beds === 'offer') ? Number(bedCount) : null,
      car: coming && car !== '' ? carAnswers[car] : null,
      freeSeats: coming && car === 'yes' ? Number(freeSeats) : null,
      comment: trimmed(comment) || null,
    }
  }

  function refusedByClient(): Record<string, Message> {
    if (status === '') return {}
    const refusals = refusalsOf(AnswerBody, answers(status), { bedCount: 'tooLarge' })
    return { ...textsOf(refusals), ...incomplete() }
  }

  function textsOf(refusals: ServerFieldError[]): Record<string, Message> {
    return Object.fromEntries(refusals.map((refused) => [formFields.includes(refused.field) ? refused.field : 'form', messageOfRefusal(refused, texts)]))
  }

  function askedFields(): string[] {
    if (!coming) return ['comment']
    const counts = [beds === 'need' || beds === 'offer' ? 'bedCount' : '', car === 'yes' ? 'freeSeats' : '']
    return ['beds', 'car', 'comment', ...(partial ? ['arrival', 'departure', 'order'] : []), ...counts]
  }

  function currentErrors(): Record<string, Message> {
    const now = status === '' ? undefined : answers(status)
    const standing = refusal?.errors.filter(({ field }) => !now || !(field in now) || now[field as keyof ResponseValues] === refusal.values[field as keyof ResponseValues])
    return { ...(failure && { form: failure }), ...textsOf(standing ?? []), ...Object.fromEntries(Object.entries(refusedByClient()).filter(([field]) => checked.includes(field))) }
  }

  const errors = currentErrors()

  async function submit(event: FormEvent) {
    event.preventDefault()
    focusAfterSave.press(`${id}-save`)
    setSaved(false)
    setFailure(undefined)
    if (status === '') return
    const found = refusedByClient()
    if (Object.keys(found).length > 0) {
      setChecked(askedFields())
      focusFirst({ ...errors, ...found })
      return
    }
    setRefusal(undefined)
    await run(() => send(answers(status)), `${id}-save`)
  }

  async function send(values: ResponseValues): Promise<true> {
    const result = await orFallback<SaveResult>(() => onSave(values), { status: 'failed', failure: noAnswer })
    await shownLongEnough()
    if (!mounted.current || (result.status === 'failed' && result.failure === signedOut)) return true
    const refused = result.status === 'invalid' && result.errors.length > 0
    setChecked(refused ? askedFields() : [])
    if (result.status === 'saved') {
      if (onSaved) onSaved(result.values)
      else setSaved(true)
    } else if (result.status === 'invalid' && refused) {
      setRefusal({ values, errors: result.errors })
      focusFirst(textsOf(result.errors))
    } else {
      setFailure(result.status === 'failed' ? result.failure : messageOfAnswer({ status: 422 }, texts))
      focusAfterSave.focusPressed()
    }
    return true
  }

  function focusFirst(found: Record<string, Message>) {
    const first = formFields.find((field) => found[field])
    if (!first) {
      focusAfterSave.focusPressed()
      return
    }
    const end = ends.find((candidate) => candidate === first)
    const value = end && stated[end]
    const timeOnly = end && (oneDay || (value?.day && !outside(value.day) && (value.time === '' || !liesOnAStep(value))))
    focusAfterSave.focus(`${id}-${focusTarget[first] ?? (timeOnly ? `${first}-time` : first)}`)
  }

  function fieldError(field: string, message: Message | undefined) {
    return <FieldError id={`${id}-${field}-error`} errors={message ? [{ message: translate(message.id, message.args) }] : []} />
  }

  function error(field: string) {
    return fieldError(field, errors[field])
  }

  function described(field: string, forced?: boolean) {
    const invalid = forced ?? Boolean(errors[field])
    return { 'aria-invalid': invalid ? true : undefined, 'aria-describedby': invalid ? `${id}-${field}-error` : undefined }
  }

  function when(end: End) {
    const value = shown(end)
    const name = oneDay ? `response-${end}-one-day` : `response-${end}`
    const dayLabel = translate(`response-${end}-day`)
    const arrivalDay = shown('arrival').day
    const orderField = end === 'departure' && wrongOrder
    return (
      <FieldSet data-invalid={errors[end] || orderField ? true : undefined} className="min-w-0 gap-2">
        <FieldLegend variant="label" className="mb-0">
          {translate(name)}
        </FieldLegend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
          {!oneDay && (
            <Field>
              <FieldLabel id={`${id}-${end}-label`} htmlFor={`${id}-${end}`} className="sr-only">
                {dayLabel}
              </FieldLabel>
              <DatePicker
                id={`${id}-${end}`}
                labelId={`${id}-${end}-label`}
                value={value.day}
                onChange={(day) => change(end, { ...value, day })}
                gridLabel={dayLabel}
                navigationLabel={translate(`response-${end}-months`)}
                displayFormat={{ weekday: 'short', day: 'numeric', month: 'long' }}
                firstDay={end === 'departure' && arrivalDay && !outside(arrivalDay) ? arrivalDay : firstDay}
                lastDay={lastDay}
                aria-required={value.time ? true : undefined}
                {...described(end)}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor={`${id}-${end}-time`} className="sr-only">
              {translate(`response-${end}-time`)}
            </FieldLabel>
            <Input
              id={`${id}-${end}-time`}
              type="time"
              step={1800}
              aria-required={oneDay || value.day ? true : undefined}
              value={value.time}
              onChange={(event) => change(end, { ...value, time: event.target.value.slice(0, 5) })}
              className="appearance-none [&::-webkit-calendar-picker-indicator]:hidden"
              {...(orderField ? described('order', true) : described(end))}
            />
          </Field>
        </div>
        {error(end)}
        {end === 'departure' && fieldError('order', wrongOrder ? { id: orderText(oneDay) } : undefined)}
      </FieldSet>
    )
  }

  function preview() {
    if (endsTooEarly || anyOutside) return null
    const start = wallClock(`${firstDay}T00:00`).getTime()
    const span = addDays(start, days).getTime() - start
    const share = (value: string) => Math.min(1, Math.max(0, (wallClock(value).getTime() - start) / span))
    const period = formatPeriod({ arrival, departure }, days, locale, translate)
    return (
      <div className="flex flex-col gap-1">
        <DayLabels firstDay={firstDay} lastDay={lastDay} className="w-full" />
        <PresenceBar
          days={days}
          from={arrival ? share(arrival) : 0}
          to={departure ? share(departure) : 1}
          tentative={status === 'tentative'}
          label={translate('response-preview', { period })}
          className="w-full"
        />
      </div>
    )
  }

  return (
    <form noValidate onSubmit={submit} aria-label={question}>
      <FieldGroup>
        <fieldset disabled={pending} className="contents">
          <FieldSet className="min-w-0">
            {inCard ? (
              <FieldLegend id={`${id}-question`} className="sr-only">
                {question}
              </FieldLegend>
            ) : (
              <FieldLegend id={`${id}-status-legend`} className="mb-0 max-w-full">
                <h2 data-part="question" id={`${id}-question`} tabIndex={-1} className="wrap-anywhere">
                  {question}
                </h2>
              </FieldLegend>
            )}
            {intro}
            {declineOnly ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-pressed={status === 'declined'}
                onClick={() => answer(status === 'declined' ? '' : 'declined')}
                className="relative w-full overflow-hidden aria-pressed:border-primary aria-pressed:bg-selected aria-pressed:after:absolute aria-pressed:after:inset-x-0 aria-pressed:after:bottom-0 aria-pressed:after:h-0.75 aria-pressed:after:bg-primary forced-colors:aria-pressed:border-3 forced-colors:aria-pressed:border-[Highlight]"
              >
                <StatusSign status="declined" className={answerSign} />
                {translate('response-decline')}
              </Button>
            ) : (
              <RadioGroup
                data-part="answers"
                variant="choice"
                id={`${id}-status`}
                aria-labelledby={`${id}-question`}
                value={status}
                onValueChange={(value) => answer(value as Status)}
                className={cn(inCard && '@max-[19rem]/field-group:grid-cols-1')}
              >
                {statuses.map((option) => (
                  <RadioGroupChoice key={option} id={`${id}-status-${option}`} value={option} sign={<StatusSign status={option} className={answerSign} />}>
                    {translate(`response-status-${option}`)}
                  </RadioGroupChoice>
                ))}
              </RadioGroup>
            )}
            {visibility && !inCard && <FieldDescription>{visibility}</FieldDescription>}
          </FieldSet>

          {coming && (
            <FieldSet>
              <FieldLegend id={`${id}-when-legend`}>{translate('response-when')}</FieldLegend>
              <RadioGroup
                variant="choice"
                aria-labelledby={`${id}-when-legend`}
                value={partial ? 'partial' : 'whole'}
                onValueChange={choosePartial}
                className="grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]"
              >
                <RadioGroupChoice value="whole" detail={withProbable(wholeDetail(), daysProbable, 'at-start', translate)}>
                  {translate('response-when-whole')}
                </RadioGroupChoice>
                <RadioGroupChoice value="partial">{translate('response-when-partial')}</RadioGroupChoice>
              </RadioGroup>
              {partial && (
                <>
                  {when('arrival')}
                  {when('departure')}
                  {preview()}
                </>
              )}
              <p role="status" className="sr-only">
                {movedDay && translate('response-departure-moved', { day: formatDay(movedDay, locale, { weekday: 'short', day: 'numeric', month: 'long' }) })}
              </p>
            </FieldSet>
          )}

          {coming && (
            <FieldSet data-invalid={errors.beds ? true : undefined}>
              <FieldLegend id={`${id}-beds-legend`}>{translate('response-beds')}</FieldLegend>
              <RadioGroup
                variant="choice"
                id={`${id}-beds`}
                aria-labelledby={`${id}-beds-legend`}
                value={beds}
                onValueChange={(value) => setBeds(value as Beds)}
                className="grid-cols-[repeat(auto-fit,minmax(7rem,1fr))]"
                aria-required="true"
                {...described('beds')}
              >
                {bedChoices.map((option) => (
                  <RadioGroupChoice key={option} id={`${id}-beds-${option}`} value={option}>
                    {translate(`response-beds-${option}`)}
                  </RadioGroupChoice>
                ))}
              </RadioGroup>
              {error('beds')}
              {(beds === 'need' || beds === 'offer') && (
                <Field orientation="horizontal" data-invalid={errors.bedCount ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-bedCount`}>{translate('response-bed-count')}</FieldLabel>
                  <Input
                    id={`${id}-bedCount`}
                    type="number"
                    inputMode="numeric"
                    min={answerBodyBedCountMin}
                    max={answerBodyBedCountMax}
                    aria-required="true"
                    className="w-20"
                    value={bedCount}
                    onChange={(event) => setBedCount(event.target.value)}
                    {...described('bedCount')}
                  />
                </Field>
              )}
              {error('bedCount')}
            </FieldSet>
          )}

          {coming && (
            <FieldSet data-invalid={errors.car ? true : undefined}>
              <FieldLegend id={`${id}-car-legend`}>{translate('response-car')}</FieldLegend>
              <RadioGroup
                variant="choice"
                id={`${id}-car`}
                aria-labelledby={`${id}-car-legend`}
                value={car}
                onValueChange={(value) => setCar(value as Car)}
                className="grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]"
                aria-required="true"
                {...described('car')}
              >
                {carChoices.map((option) => (
                  <RadioGroupChoice key={option} id={`${id}-car-${option}`} value={option}>
                    {translate(`response-car-${option}`)}
                  </RadioGroupChoice>
                ))}
              </RadioGroup>
              {error('car')}
              {car === 'yes' && (
                <Field orientation="horizontal" data-invalid={errors.freeSeats ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-freeSeats`}>{translate('response-free-seats')}</FieldLabel>
                  <Input
                    id={`${id}-freeSeats`}
                    type="number"
                    inputMode="numeric"
                    min={answerBodyFreeSeatsMin}
                    max={answerBodyFreeSeatsMax}
                    aria-required="true"
                    className="w-20"
                    value={freeSeats}
                    onChange={(event) => setFreeSeats(event.target.value)}
                    {...described('freeSeats')}
                  />
                </Field>
              )}
              {error('freeSeats')}
            </FieldSet>
          )}

          {status !== '' && (
            <Field data-invalid={errors.comment ? true : undefined}>
              <FieldLabel htmlFor={`${id}-comment`}>{translate('response-comment')}</FieldLabel>
              <Textarea
                id={`${id}-comment`}
                rows={3}
                maxLength={answerBodyCommentMax}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                {...described('comment')}
              />
              {error('comment')}
            </Field>
          )}
        </fieldset>
        {status !== '' && (
          <div className="flex flex-col gap-2">
            <div role="status">{saved && saveNotice && <Alert variant="success">{saveNotice}</Alert>}</div>
            {visibility && inCard && <p className="text-sm text-muted-foreground">{visibility}</p>}
            {changeable && <p className="text-sm text-muted-foreground">{changeable}</p>}
            <ActionButton id={`${id}-save`} action={action} runningText="running-save" type="submit" size="lg" className="w-full">
              {translate(declineOnly ? 'response-save-decline' : 'response-save')}
            </ActionButton>
            {outOfDate && <Alert variant="warning">{translate('error-last-state')}</Alert>}
          </div>
        )}
        <div role="alert">{errors.form && <FailureAlert failure={errors.form} />}</div>
      </FieldGroup>
    </form>
  )
}
