import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useRef, useState, type BaseSyntheticEvent } from 'react'
import { useForm } from 'react-hook-form'
import { changeSettings, getLegalLinksQueryKey, getReadSettingsQueryKey, readSettings } from '@/api/generated/api'
import type { FieldError as ServerFieldError, Setting } from '@/api/generated/model'
import { ActionBar } from '@/components/ActionBar'
import { QuestionDialog } from '@/components/QuestionDialog'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useTranslate } from '@/l10n/translate'
import { orFallback } from '@/lib/succeeded'
import { LockedText } from './LockedText'
import { PeriodField } from './PeriodField'
import { settingErrorMessage } from './settingErrorMessage'
import { SettingField } from './SettingField'
import { changedSettings, enteredValue, isPeriod, nameOf, periodsToConfirm, problemOf, settingKeys, settingOf, shortensPeriod, valuesOf, type PeriodName, type SettingName, type SettingsValues } from './settingValues'

type Question = { periods: PeriodName[]; reason?: string }

export function SettingsForm({ settings }: { settings: Setting[] }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [shown, setShown] = useState(settings)
  const [outcome, setOutcome] = useState<'saved' | 'failed'>()
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState<Question>({ periods: [] })
  const [confirming, setConfirming] = useState(false)
  const focusAfterQuestion = useRef<string>(undefined)
  const form = useForm<SettingsValues>({ defaultValues: valuesOf(settings) })
  const { errors, isSubmitting } = form.formState
  const busy = isSubmitting || confirming
  const focusAfterSave = useFocusAfterSave(busy)
  const saveId = `${id}-save`

  function submit(event: BaseSyntheticEvent) {
    focusAfterSave.press(saveId)
    return form.handleSubmit(askOrSave)(event)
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
    if (typeof answer === 'object') return ask(answer)
    if (answer) return
    setOutcome('failed')
    focusAfterSave.focusPressed()
  }

  function ask(next: Question) {
    focusAfterQuestion.current = saveId
    setQuestion(next)
    setAsking(true)
  }

  async function saveConfirmed() {
    setConfirming(true)
    const answer = await save(form.getValues(), question.periods)
    setConfirming(false)
    if (typeof answer === 'object') setQuestion({ periods: answer.periods })
    return answer
  }

  async function save(values: SettingsValues, confirmed: PeriodName[]): Promise<boolean | Required<Question>> {
    const changes = changedSettings(values, shown).map((name) => ({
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
      focusAfterSave.focusPressed()
      await queryClient.invalidateQueries({ queryKey: getLegalLinksQueryKey() })
      return true
    }
    if (result?.status === 422) {
      const unconfirmed = periodsToConfirm(result.data.errors)
      if (unconfirmed.length > 0) {
        await showCurrentPeriods()
        return { periods: [...confirmed, ...unconfirmed], reason: translate('settings-question-changed') }
      }
      const locked = result.data.errors.some(({ code }) => code === 'locked') ? await showLocks() : []
      report(result.data.errors, locked)
      return true
    }
    if (result?.status === 401) {
      await navigate({ to: '/sign-in' })
      return true
    }
    return false
  }

  async function showCurrentPeriods() {
    const read = await orFallback(() => readSettings(), undefined)
    if (read?.status !== 200) return
    const periods = read.data.settings.filter(({ key }) => key === settingKeys.commentDays || key === settingKeys.responseDays)
    const changed = changedSettings(form.getValues(), shown)
    setShown(shown.map((setting) => settingOf(periods, setting.key) ?? setting))
    for (const { key } of periods) {
      const name = nameOf(key)
      if (name && !changed.includes(name)) showValue(name, valuesOf(periods))
    }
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
    const refused = new Map(problems.map(({ field, code }) => [nameOf(field), code]))
    for (const [name, code] of refused) {
      if (name) form.setError(name, { type: 'server', message: settingErrorMessage(translate, name, code) })
      else setOutcome('failed')
    }
    const first = (Object.keys(settingKeys) as SettingName[]).find((name) => refused.has(name) && !settingOf(locked, settingKeys[name]))
    const target = first ? `${id}-${controlOf(first)}` : saveId
    focusAfterSave.focus(target)
    focusAfterQuestion.current = target
  }

  function controlOf(name: SettingName) {
    return isPeriod(name) && form.getValues(`${name}Never`) ? `${name}Never` : name
  }

  function fieldOf(name: SettingName) {
    return { id: `${id}-${name}`, locked: settingOf(shown, settingKeys[name])?.source === 'operator', error: errors[name]?.message }
  }

  const consequence = translate(question.periods.includes('responseDays') ? 'settings-question-responses' : 'settings-question-comments')
  const languageDefault = settingOf(shown, settingKeys.defaultLanguage)?.default

  return (
    <form noValidate data-slot="sections" className="flex flex-col" onSubmit={submit}>
      <fieldset disabled={busy} className="contents">
        <Section endedByBar className="pb-4">
          <FieldGroup>
            <SettingField {...fieldOf('ensembleName')} label={translate('settings-ensemble-name')}>
              {(control) => (control.disabled ? <LockedText {...control} {...form.register('ensembleName')} /> : <Input {...control} autoComplete="off" {...form.register('ensembleName')} />)}
            </SettingField>
            <SettingField {...fieldOf('contactMail')} label={translate('settings-contact-mail')}>
              {(control) => (control.disabled ? <LockedText {...control} {...form.register('contactMail')} /> : <Input {...control} type="email" autoComplete="off" {...form.register('contactMail')} />)}
            </SettingField>
            <SettingField {...fieldOf('privacyUrl')} label={translate('settings-privacy-url')}>
              {(control) => (control.disabled ? <LockedText {...control} {...form.register('privacyUrl')} /> : <Input {...control} type="url" autoComplete="off" {...form.register('privacyUrl')} />)}
            </SettingField>
            <SettingField {...fieldOf('imprintUrl')} label={translate('settings-imprint-url')}>
              {(control) => (control.disabled ? <LockedText {...control} {...form.register('imprintUrl')} /> : <Input {...control} type="url" autoComplete="off" {...form.register('imprintUrl')} />)}
            </SettingField>
            <SettingField
              {...fieldOf('defaultLanguage')}
              label={translate('settings-default-language')}
              hint={translate('settings-default', { value: translate(`language-name-${languageDefault}`) })}
            >
              {(control) => (
                <NativeSelect {...control} {...form.register('defaultLanguage')}>
                  <NativeSelectOption value="">{translate('settings-default-language-none')}</NativeSelectOption>
                  <NativeSelectOption value="de" lang="de">
                    {translate('language-name-de')}
                  </NativeSelectOption>
                  <NativeSelectOption value="en" lang="en">
                    {translate('language-name-en')}
                  </NativeSelectOption>
                </NativeSelect>
              )}
            </SettingField>
            <PeriodField
              {...fieldOf('commentDays')}
              name="commentDays"
              label={translate('settings-comment-days')}
              neverLabel={translate('settings-comments-never')}
              neverHint={translate('settings-comments-never-hint')}
              defaultDays={Number(settingOf(shown, settingKeys.commentDays)?.default)}
              form={form}
            />
            <PeriodField
              {...fieldOf('responseDays')}
              name="responseDays"
              label={translate('settings-response-days')}
              neverLabel={translate('settings-responses-never')}
              defaultDays={Number(settingOf(shown, settingKeys.responseDays)?.default)}
              form={form}
            />
          </FieldGroup>
        </Section>
        <ActionBar detached alert={outcome === 'failed' && <Alert variant="error">{translate('error-unexpected')}</Alert>}>
          <div role="status" className="w-full empty:hidden">
            {outcome === 'saved' && <Alert variant="success">{translate('member-saved')}</Alert>}
          </div>
          <Button id={saveId} type="submit" className="h-auto min-h-11 py-2 whitespace-normal" disabled={busy}>
            {translate('member-save')}
          </Button>
        </ActionBar>
      </fieldset>
      <QuestionDialog
        open={asking}
        onOpenChange={setAsking}
        title={translate('settings-question-title')}
        description={question.reason ? `${question.reason} ${consequence}` : consequence}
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
