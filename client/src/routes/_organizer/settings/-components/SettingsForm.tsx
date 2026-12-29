import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState, type BaseSyntheticEvent, type ReactNode } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { changeSettings, getLegalLinksQueryKey, getReadSettingsQueryKey, readSettings } from '@/api/generated/api'
import type { FieldError as ServerFieldError, Setting } from '@/api/generated/model'
import { ActionBar } from '@/components/ActionBar'
import { QuestionDialog } from '@/components/QuestionDialog'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import type { Outcome } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { errorOfRefusal, messageOfAnswer, messageOfError, messageOfRefusal, noAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'
import { clearStoredChoices } from '@/participation/invite/storedChoices'
import type { FieldState } from './SettingField'
import { changedSettings, enteredValue, isPeriod, nameOf, periodsToConfirm, problemOf, settingKeys, settingOf, shortensPeriod, valuesOf, type PeriodName, type SettingName, type SettingsValues } from './settingValues'
import { settingTexts } from './settingTexts'
import { isLocked, isTableLocked, type ChangeableTable } from './tables'

type Question = { periods: PeriodName[]; reason?: Message }

type FieldsProps = { form: UseFormReturn<SettingsValues>; fieldOf: (name: SettingName) => FieldState; settings: Setting[] }

type SettingsFormProps = { table: ChangeableTable; settings: Setting[]; children: (fields: FieldsProps) => ReactNode }

export function SettingsForm({ table, settings, children }: SettingsFormProps) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [shown, setShown] = useState(settings)
  const [outcome, setOutcome] = useState<'saved' | Message>()
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState<Question>({ periods: [] })
  const [confirming, setConfirming] = useState(false)
  const focusAfterQuestion = useRef<string>(undefined)
  const form = useForm<SettingsValues>({ defaultValues: valuesOf(settings) })
  const { errors, isSubmitting } = form.formState
  const busy = isSubmitting || confirming
  const focusAfterSave = useFocusAfterSave(busy)
  const saveId = `${id}-save`
  const firstLockId = `${id}-${Object.keys(table.rows).map(nameOf).find(Boolean)}-lock`
  const canSave = !isTableLocked(shown, table)
  const showsBar = canSave || outcome === 'saved'

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ type }) => {
          if (type === 'change') setOutcome((current) => (current === 'saved' ? undefined : current))
        },
      }),
    [form],
  )

  function submit(event: BaseSyntheticEvent) {
    event.preventDefault()
    if (!canSave) return
    focusAfterSave.press(saveId)
    void form.handleSubmit(askOrSave)(event)
  }

  async function askOrSave(values: SettingsValues) {
    setOutcome(undefined)
    const changed = changedSettings(values, shown)
    const problems = changed.flatMap((name) => {
      const code = problemOf(name, enteredValue(values, name))
      return code ? [{ field: settingKeys[name], code }] : []
    })
    if (problems.length > 0) return report(problems)
    const shortened = changed.filter(isPeriod).filter((name) => shortensPeriod(name, enteredValue(values, name), shown))
    if (shortened.length > 0) return ask({ periods: shortened })
    const answer = await save(values, [])
    if (answer === true) return
    if ('periods' in answer) return ask(answer)
    setOutcome(answer)
    return focusAfterSave.focusPressed()
  }

  function ask(next: Question) {
    focusAfterQuestion.current = saveId
    setQuestion(next)
    setAsking(true)
  }

  async function saveConfirmed(): Promise<Outcome> {
    setConfirming(true)
    const answer = await save(form.getValues(), question.periods)
    setConfirming(false)
    if (answer === true || !('periods' in answer)) return answer
    setQuestion({ periods: answer.periods })
    return answer.reason
  }

  async function save(values: SettingsValues, confirmed: PeriodName[]): Promise<Outcome | Required<Question>> {
    const changed = changedSettings(values, shown)
    const changes = changed.map((name) => ({
      key: settingKeys[name],
      value: enteredValue(values, name) || null,
      confirmsEarlierDeletion: (isPeriod(name) && confirmed.includes(name)) || undefined,
    }))
    const result = await orFallback(() => changeSettings({ changes }), undefined)
    if (result?.status === 200) {
      queryClient.setQueryData(getReadSettingsQueryKey(), result)
      setShown(result.data.settings)
      form.setValues(valuesOf(result.data.settings))
      setOutcome('saved')
      focusAfterSave.focus(isTableLocked(result.data.settings, table) ? firstLockId : saveId)
      await queryClient.invalidateQueries({ queryKey: getLegalLinksQueryKey() })
      return true
    }
    if (result?.status === 422 && result.data.errors.some(({ field }) => nameOf(field))) {
      const unconfirmed = periodsToConfirm(result.data.errors)
      if (unconfirmed.length > 0) {
        const locked = await showCurrentPeriods()
        const refused = changed.filter((name) => settingOf(locked, settingKeys[name]))
        if (refused.length > 0) {
          report(refused.map((name) => ({ field: settingKeys[name], code: 'locked' })), locked)
          return true
        }
        return { periods: [...confirmed, ...unconfirmed], reason: { id: 'settings-question-changed' } }
      }
      const locked = result.data.errors.some(({ code }) => code === 'locked') ? await showLocks() : []
      report(result.data.errors, locked)
      return true
    }
    if (result?.status === 401) {
      clearStoredChoices()
      await navigate({ to: '/sign-in' })
      return true
    }
    return result ? messageOfAnswer(result, settingTexts) : noAnswer
  }

  async function showCurrentPeriods(): Promise<Setting[]> {
    const read = await orFallback(() => readSettings(), undefined)
    if (read?.status !== 200) return []
    const periods = read.data.settings.filter(({ key }) => key === settingKeys.commentDays || key === settingKeys.responseDays)
    const locked = periods.filter(({ source }) => source === 'operator')
    const changed = changedSettings(form.getValues(), shown)
    setShown(shown.map((setting) => settingOf(periods, setting.key) ?? setting))
    for (const { key } of periods) {
      const name = nameOf(key)
      if (name && (!changed.includes(name) || settingOf(locked, key))) showValue(name, valuesOf(periods))
    }
    return locked
  }

  function showValue(name: SettingName, values: SettingsValues) {
    form.setValue(name, values[name])
    if (isPeriod(name)) form.setValue(`${name}Never`, values[`${name}Never`])
  }

  async function showLocks(): Promise<Setting[]> {
    const read = await orFallback(() => readSettings(), undefined)
    if (read?.status !== 200) return []
    const locked = read.data.settings.filter(({ source }) => source === 'operator')
    const values = valuesOf(locked)
    setShown(shown.map((setting) => settingOf(locked, setting.key) ?? setting))
    for (const { key } of locked) {
      const name = nameOf(key)
      if (name) showValue(name, values)
    }
    return locked
  }

  function report(problems: ServerFieldError[], locked: Setting[] = []) {
    for (const problem of problems) {
      const name = nameOf(problem.field)
      if (name) form.setError(name, errorOfRefusal(problem))
      else setOutcome(messageOfRefusal(problem, settingTexts))
    }
    const refusedNames = (Object.keys(settingKeys) as SettingName[]).filter((name) => problems.some(({ field }) => nameOf(field) === name))
    const open = refusedNames.find((name) => !settingOf(locked, settingKeys[name]))
    const target = open ? `${id}-${controlOf(open)}` : refusedNames[0] ? `${id}-${refusedNames[0]}-lock` : saveId
    focusAfterSave.focus(target)
    focusAfterQuestion.current = target
  }

  function controlOf(name: SettingName) {
    return isPeriod(name) && form.getValues(`${name}Never`) ? `${name}Never` : name
  }

  function fieldOf(name: SettingName): FieldState {
    const message = messageOfError(name, errors[name], settingTexts)
    return { id: `${id}-${name}`, locked: isLocked(shown, settingKeys[name]), error: message && translate(message.id, message.args) }
  }

  const consequence = translate(question.periods.includes('responseDays') ? 'settings-question-responses' : 'settings-question-comments')

  return (
    <form noValidate data-slot="sections" className="flex flex-col" onSubmit={submit}>
      <fieldset disabled={busy} className="contents">
        <Section endedByBar={showsBar} className={showsBar ? 'pb-4' : undefined}>
          <FieldGroup>{children({ form, fieldOf, settings: shown })}</FieldGroup>
        </Section>
        {showsBar && (
          <ActionBar detached alert={typeof outcome === 'object' && <Alert variant="error">{translate(outcome.id, outcome.args)}</Alert>}>
            <div role="status" className="w-full empty:hidden">
              {outcome === 'saved' && <Alert variant="success">{translate('member-saved')}</Alert>}
            </div>
            {canSave && (
              <Button id={saveId} type="submit" className="h-auto min-h-11 py-2 whitespace-normal" disabled={busy}>
                {translate('member-save')}
              </Button>
            )}
            {busy ? (
              <Button type="button" variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" disabled>
                {translate('member-cancel')}
              </Button>
            ) : (
              <Button asChild variant="outline" className="h-auto min-h-11 py-2 whitespace-normal">
                <Link to="/settings" activeOptions={{ exact: true }}>{translate(outcome === 'saved' ? 'settings-all' : 'member-cancel')}</Link>
              </Button>
            )}
          </ActionBar>
        )}
      </fieldset>
      <QuestionDialog
        open={asking}
        onOpenChange={setAsking}
        title={translate('settings-question-title')}
        description={question.reason ? `${translate(question.reason.id, question.reason.args)} ${consequence}` : consequence}
        confirmLabel={translate('member-save')}
        onConfirm={saveConfirmed}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(focusAfterQuestion.current ?? saveId)?.focus()
        }}
      />
    </form>
  )
}
