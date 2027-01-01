import { useQueryClient, type Query } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useRef, useState, type BaseSyntheticEvent } from 'react'
import { Controller, useForm, type FieldErrors, type FieldPath } from 'react-hook-form'
import { addMember, changeMember, getListMembersQueryKey, getListSectionsQueryKey, getListSectionsQueryOptions, grantRole, revokeRole, useListSections } from '@/api/generated/api'
import type { FieldError as ServerFieldError, Member } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { FieldFailed } from '@/components/FieldFailed'
import { Section } from '@/components/Section'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { availableData } from '@/lib/source'
import { errorOfRefusal, messageOfAnswer, messageOfError, messageOfRefusal, noAnswer, signedOut } from '@/lib/refusal'
import { schemaResolver } from '@/lib/schemaCheck'
import { finished } from '@/lib/succeeded'
import { memberListSearch } from '@/roster/memberListStore'
import { countNewlyActive } from './countNewlyActive'
import { DeleteMember } from './DeleteMember'
import { ExportMember } from './ExportMember'
import { memberSchema, type MemberValues } from './memberSchema'
import { memberTexts } from './memberTexts'
import { NewLinksQuestion } from './NewLinksQuestion'

const fields = ['firstName', 'lastName', 'mail', 'language', 'active', 'organizer', 'sectionId', 'sheetMusicForm'] as const

type MemberFormProps = { member?: Member; organizer?: boolean; onDeleteQuestionChange?: (open: boolean) => void }

function isField(name: string): name is (typeof fields)[number] {
  return (fields as readonly string[]).includes(name)
}

function namesField(errors: ServerFieldError[]) {
  return errors.some(({ field }) => isField(field))
}

function changesWithMember({ queryKey }: Query) {
  return /^\/api\/(organizers|projects|gatherings)(\/|$)/.test(String(queryKey[0]))
}

export function MemberForm({ member, organizer = false, onDeleteQuestionChange }: MemberFormProps) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [refusal, setRefusal] = useState<Message>()
  const [shownRole] = useState(organizer)
  const [question, setQuestion] = useState<{ count: number; values: MemberValues }>()
  const [asking, setAsking] = useState(false)
  const focusAfterQuestion = useRef<string>(undefined)
  const countedAsActive = useRef(member?.active ?? false)
  const failedToLoad = useFailedToLoad()
  const sectionsQuery = useListSections()
  const loadedSections = availableData(sectionsQuery)
  const sections = loadedSections ?? []
  const sectionsMissing = !loadedSections && failedToLoad(sectionsQuery)
  const form = useForm<MemberValues>({
    defaultValues: { firstName: '', lastName: '', mail: '', language: 'de', active: true, sectionId: null, sheetMusicForm: null, ...member, organizer: shownRole },
    resolver: schemaResolver(memberSchema),
    shouldFocusError: false,
  })
  const { errors } = form.formState
  const { action, pending, submit: run } = useSubmission()
  const focusAfterSave = useFocusAfterSave(pending)

  async function done(state?: { deleted: string }) {
    await queryClient.invalidateQueries({ predicate: changesWithMember })
    await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    await navigate({ to: '/members', search: memberListSearch(), state, replace: state !== undefined })
  }

  function sectionsStandNow() {
    return queryClient.getQueryData(getListSectionsQueryOptions().queryKey)?.status === 200
  }

  function report(serverErrors: ServerFieldError[]) {
    if (serverErrors.some((error) => error.field === 'sectionId')) form.setValue('sectionId', null)
    for (const error of serverErrors) {
      if (isField(error.field)) form.setError(error.field, errorOfRefusal(error))
      else setRefusal(messageOfRefusal(error, memberTexts))
    }
    if (serverErrors.some((error) => error.field === 'sectionId'))
      void queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() })
    const first = fields.find((field) => serverErrors.some((error) => error.field === field))
    setAsking(false)
    const refusedId = first === 'sectionId' && !sectionsStandNow() ? `${id}-sectionId-error` : first && `${id}-${first}`
    focusAfterQuestion.current = refusedId
    if (refusedId) focusAfterSave.focus(refusedId)
    else focusAfterSave.focusPressed()
  }

  async function refuse(reason: Message) {
    if (reason === signedOut) return
    await shownLongEnough()
    setAsking(false)
    setRefusal(reason)
    focusAfterSave.focusPressed()
  }

  function ask(asked: { count: number; values: MemberValues }) {
    focusAfterQuestion.current = undefined
    setQuestion(asked)
    setAsking(true)
  }

  async function saveRole(memberId: number, chosen: boolean) {
    await queryClient.invalidateQueries({ predicate: changesWithMember, refetchType: 'none' })
    await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey(), refetchType: 'none' })
    const result = await (chosen ? grantRole(memberId) : revokeRole(memberId))
    await shownLongEnough()
    if (result.status === 204) return done()
    if (result.status === 422 && namesField(result.data.errors)) return report(result.data.errors)
    return refuse(messageOfAnswer(result, memberTexts))
  }

  async function store(values: MemberValues, newLinks?: boolean): Promise<Outcome> {
    const { organizer: chosen, ...change } = values
    const result = member ? await changeMember(member.id, { ...change, newLinks }) : await addMember(change)
    await shownLongEnough()
    if (result.status === 409) ask({ count: result.data.count, values })
    else if (result.status === 422 && namesField(result.data.errors)) report(result.data.errors)
    else if (result.status !== 200 && result.status !== 201) return messageOfAnswer(result, memberTexts)
    else {
      if (result.data.active && !countedAsActive.current) {
        countNewlyActive(queryClient, member)
        countedAsActive.current = true
      }
      if (!(await finished(() => (member && chosen !== shownRole ? saveRole(member.id, chosen) : done())))) await refuse(noAnswer)
    }
    return true
  }

  function submit(event: BaseSyntheticEvent) {
    focusAfterSave.press(`${id}-save`)
    return form.handleSubmit((values) => run(() => saveOrRefuse(values), `${id}-save`), focusFirstRefused)(event)
  }

  function focusFirstRefused(refused: FieldErrors<MemberValues>) {
    setRefusal(undefined)
    const first = fields.find((field) => refused[field])
    if (first) focusAfterSave.focus(`${id}-${first}`)
  }

  async function saveOrRefuse(values: MemberValues): Promise<Outcome> {
    if (!(await finished(() => save(values)))) await refuse(noAnswer)
    return true
  }

  async function save(values: MemberValues) {
    setRefusal(undefined)
    const outcome = await store(values)
    if (outcome !== true) await refuse(outcome)
  }

  function described(field: FieldPath<MemberValues>) {
    return {
      'aria-invalid': errors[field] ? (true as const) : undefined,
      'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
    }
  }

  function checkbox(name: 'active' | 'organizer') {
    return (
      <Controller
        control={form.control}
        name={name}
        rules={name === 'active' ? { deps: errors.organizer?.type === 'server' ? [] : 'organizer' } : undefined}
        render={({ field: { ref, value, onChange } }) => (
          <Checkbox
            ref={ref}
            id={`${id}-${name}`}
            checked={value}
            onCheckedChange={(checked) => onChange(checked === true)}
            {...described(name)}
          />
        )}
      />
    )
  }

  function errorOf(field: FieldPath<MemberValues>) {
    const message = messageOfError(field, errors[field], memberTexts)
    return <FieldError id={`${id}-${field}-error`} tabIndex={field === 'sectionId' ? -1 : undefined} errors={message ? [{ message: translate(message.id, message.args) }] : []} />
  }

  return (
    <>
      <Section>
        <form noValidate onSubmit={submit}>
          <FieldGroup>
            <fieldset disabled={pending} className="contents">
              <div className="grid gap-4 @field/field-group:grid-cols-2">
                <Field data-invalid={errors.firstName ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-firstName`}>{translate('member-first-name')}</FieldLabel>
                  <Input id={`${id}-firstName`} autoComplete="off" aria-required="true" {...described('firstName')} {...form.register('firstName')} />
                  {errorOf('firstName')}
                </Field>
                <Field data-invalid={errors.lastName ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-lastName`}>{translate('member-last-name')}</FieldLabel>
                  <Input id={`${id}-lastName`} autoComplete="off" aria-required="true" {...described('lastName')} {...form.register('lastName')} />
                  {errorOf('lastName')}
                </Field>
              </div>
              <Field data-invalid={errors.mail ? true : undefined}>
                <FieldLabel htmlFor={`${id}-mail`}>{translate('member-mail')}</FieldLabel>
                <Input id={`${id}-mail`} type="email" autoComplete="off" aria-required="true" {...described('mail')} {...form.register('mail')} />
                {errorOf('mail')}
              </Field>
              <Field data-invalid={errors.language ? true : undefined}>
                <FieldLabel htmlFor={`${id}-language`}>{translate('member-language')}</FieldLabel>
                <Controller
                  control={form.control}
                  name="language"
                  render={({ field: { ref, value, onChange } }) => (
                    <SelectField
                      ref={ref}
                      id={`${id}-language`}
                      label={translate('member-language')}
                      value={value}
                      onChange={onChange}
                      options={[
                        { value: 'de', label: translate('language-name-de'), lang: 'de' },
                        { value: 'en', label: translate('language-name-en'), lang: 'en' },
                      ]}
                      {...described('language')}
                    />
                  )}
                />
                {errorOf('language')}
              </Field>
              <FieldFailed failed={sectionsMissing} name={translate('member-section')} retry={sectionsQuery.refetch} focusAfterwards={`${id}-sectionId`} />
              {(errors.sectionId !== undefined || sections.length > 0) && (
                <Field data-invalid={errors.sectionId ? true : undefined}>
                  {loadedSections && (
                    <>
                      <FieldLabel htmlFor={`${id}-sectionId`}>{translate('member-section')}</FieldLabel>
                      <Controller
                        control={form.control}
                        name="sectionId"
                        render={({ field: { ref, value, onChange } }) => (
                          <SelectField
                            ref={ref}
                            id={`${id}-sectionId`}
                            label={translate('member-section')}
                            value={String(value ?? '')}
                            onChange={(chosen) => onChange(chosen === '' ? null : Number(chosen))}
                            options={[{ value: '', label: translate('member-section-none') }, ...sections.map((section) => ({ value: String(section.id), label: section.name }))]}
                            {...described('sectionId')}
                          />
                        )}
                      />
                    </>
                  )}
                  {errorOf('sectionId')}
                </Field>
              )}
              <Field data-invalid={errors.sheetMusicForm ? true : undefined}>
                <FieldLabel htmlFor={`${id}-sheetMusicForm`}>{translate('member-sheet-music')}</FieldLabel>
                <Controller
                  control={form.control}
                  name="sheetMusicForm"
                  render={({ field: { ref, value, onChange } }) => (
                    <SelectField
                      ref={ref}
                      id={`${id}-sheetMusicForm`}
                      label={translate('member-sheet-music')}
                      value={value ?? ''}
                      onChange={(chosen) => onChange(chosen === '' ? null : chosen)}
                      options={[
                        { value: '', label: translate('member-sheet-music-none') },
                        { value: 'paper', label: translate('member-sheet-music-paper') },
                        { value: 'digital', label: translate('member-sheet-music-digital') },
                      ]}
                      {...described('sheetMusicForm')}
                    />
                  )}
                />
                {errorOf('sheetMusicForm')}
              </Field>
              {member && (
                <>
                  <Field orientation="horizontal" data-invalid={errors.active ? true : undefined}>
                    {checkbox('active')}
                    <FieldLabel htmlFor={`${id}-active`}>{translate('member-active')}</FieldLabel>
                  </Field>
                  {errorOf('active')}
                  <Field orientation="horizontal" data-invalid={errors.organizer ? true : undefined}>
                    {checkbox('organizer')}
                    <FieldLabel htmlFor={`${id}-organizer`}>{translate('member-organizer')}</FieldLabel>
                  </Field>
                  {errorOf('organizer')}
                </>
              )}
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <ActionButton id={`${id}-save`} action={action} runningText="running-save" type="submit">
                {translate('member-save')}
              </ActionButton>
              <Button type="button" variant="outline" disabled={pending} onClick={() => navigate({ to: '/members', search: memberListSearch() })}>
                {translate('member-cancel')}
              </Button>
            </div>
            <div role="alert">{refusal && <FailureAlert failure={refusal} />}</div>
          </FieldGroup>
        </form>
      </Section>
      {question && (
        <NewLinksQuestion
          open={asking}
          count={question.count}
          mail={question.values.mail}
          onCancel={() => setAsking(false)}
          onDecide={(newLinks) => store(question.values, newLinks)}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById(focusAfterQuestion.current ?? `${id}-save`)?.focus()
          }}
        />
      )}
      {member && <ExportMember member={member} />}
      {member && (
        <DeleteMember
          key={member.id}
          member={member}
          locked={pending}
          onDeleted={() => done({ deleted: `${member.firstName} ${member.lastName}` })}
          onQuestionChange={onDeleteQuestionChange}
        />
      )}
    </>
  )
}
