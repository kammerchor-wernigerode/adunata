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
import { changedSettings, enteredValue, isPeriod, nameOf, problemOf, settingKeys, settingOf, shortensPeriod, valuesOf, type SettingName, type SettingsValues } from './settingValues'

export function SettingsForm({ settings }: { settings: Setting[] }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [shown, setShown] = useState(settings)
  const [outcome, setOutcome] = useState<'saved' | 'failed'>()
  const [asking, setAsking] = useState(false)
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
    if (changed.some((name) => shortensPeriod(name, enteredValue(values, name), shown))) {
      focusAfterQuestion.current = saveId
      return setAsking(true)
    }
    if (await save(values)) return
    setOutcome('failed')
    focusAfterSave.focusPressed()
  }

  async function saveConfirmed() {
    setConfirming(true)
    const done = await save(form.getValues())
    setConfirming(false)
    return done
  }

  async function save(values: SettingsValues): Promise<boolean> {
    const changes = changedSettings(values, shown).map((name) => ({ key: settingKeys[name], value: enteredValue(values, name) || null }))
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

  async function showLocks(): Promise<Setting[]> {
    const read = await orFallback(() => readSettings(), undefined)
    if (read?.status !== 200) return []
    const locked = read.data.settings.filter(({ source }) => source === 'operator')
    const values = valuesOf(locked)
    setShown(shown.map((setting) => settingOf(locked, setting.key) ?? setting))
    for (const { key } of locked) {
      const name = nameOf(key)
      if (name) form.setValue(name, values[name])
      if (name && isPeriod(name)) form.setValue(`${name}Never`, values[`${name}Never`])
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
        description={translate('settings-question-text')}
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
