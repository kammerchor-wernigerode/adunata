import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState, type ComponentProps } from 'react'
import { Controller, useForm, type FieldPath } from 'react-hook-form'
import { addMember, changeMember, getListMembersQueryKey, getListSectionsQueryKey, useListSections } from '@/api/generated/api'
import type { FieldError as ServerFieldError, Member, MemberChange } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { finished } from '@/lib/succeeded'
import { DeleteMember } from './DeleteMember'
import { memberErrorMessage } from './memberErrorMessage'

const fields = ['firstName', 'lastName', 'mail', 'language', 'active', 'organizer', 'sectionId'] as const

/** The form that adds a member or, given one, changes it. */
export function MemberForm({ member }: { member?: Member }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [refusal, setRefusal] = useState('')
  const [deleting, setDeleting] = useState(false)
  const sections = dataOf(useListSections().data) ?? []
  const form = useForm<MemberChange>({
    defaultValues: member ?? { firstName: '', lastName: '', mail: '', language: 'de', active: true, organizer: false, sectionId: null },
  })
  const { errors, isSubmitting } = form.formState
  const focusAfterSave = useRef<FieldPath<MemberChange>>(undefined)

  useEffect(() => {
    if (isSubmitting || !focusAfterSave.current) return
    form.setFocus(focusAfterSave.current)
    focusAfterSave.current = undefined
  }, [isSubmitting, form])

  async function done(state?: { deleted: string }) {
    await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
    await navigate({ to: '/members', state })
  }

  function report(serverErrors: ServerFieldError[]) {
    if (serverErrors.some((error) => error.field === 'sectionId')) form.setValue('sectionId', null)
    for (const error of serverErrors) {
      const field = (fields as readonly string[]).includes(error.field) ? (error.field as FieldPath<MemberChange>) : null
      if (field) form.setError(field, { type: 'server', message: memberErrorMessage(translate, error) })
      else setRefusal(memberErrorMessage(translate, error))
    }
    if (serverErrors.some((error) => error.field === 'sectionId'))
      void queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() })
    const first = fields.find((field) => serverErrors.some((error) => error.field === field))
    if (first) focusAfterSave.current = first
  }

  async function saveOrRefuse(values: MemberChange) {
    if (!(await finished(() => save(values)))) setRefusal(translate('error-unexpected'))
  }

  async function save(values: MemberChange) {
    setRefusal('')
    const result = member ? await changeMember(member.id, values) : await addMember(values)
    if (result.status === 200 || result.status === 201) return done()
    if (result.status === 422) return report(result.data.errors)
    if (result.status === 401) return navigate({ to: '/sign-in' })
    setRefusal(translate('error-unexpected'))
  }

  function described(field: FieldPath<MemberChange>) {
    return {
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
    }
  }

  function checkbox(name: 'active' | 'organizer', description: Pick<ComponentProps<typeof Checkbox>, 'aria-invalid' | 'aria-describedby'>) {
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field: { ref, value, onChange } }) => (
          <Checkbox
            ref={ref}
            id={`${id}-${name}`}
            checked={value}
            onCheckedChange={(checked) => onChange(checked === true)}
            {...description}
          />
        )}
      />
    )
  }

  function errorOf(field: FieldPath<MemberChange>) {
    const error = errors[field]
    return <FieldError id={`${id}-${field}-error`} errors={error ? [{ message: error.message }] : []} />
  }

  return (
    <>
      <Section>
        <form noValidate onSubmit={(event) => form.handleSubmit(saveOrRefuse)(event)}>
          <fieldset disabled={isSubmitting || deleting} className="contents">
            <FieldGroup>
              <div className="grid gap-4 @field/field-group:grid-cols-2">
                <Field data-invalid={errors.firstName ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-firstName`}>{translate('member-first-name')}</FieldLabel>
                  <Input id={`${id}-firstName`} autoComplete="off" {...described('firstName')} {...form.register('firstName')} />
                  {errorOf('firstName')}
                </Field>
                <Field data-invalid={errors.lastName ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-lastName`}>{translate('member-last-name')}</FieldLabel>
                  <Input id={`${id}-lastName`} autoComplete="off" {...described('lastName')} {...form.register('lastName')} />
                  {errorOf('lastName')}
                </Field>
              </div>
              <Field data-invalid={errors.mail ? true : undefined}>
                <FieldLabel htmlFor={`${id}-mail`}>{translate('member-mail')}</FieldLabel>
                <Input id={`${id}-mail`} type="email" autoComplete="off" {...described('mail')} {...form.register('mail')} />
                {errorOf('mail')}
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-language`}>{translate('member-language')}</FieldLabel>
                <NativeSelect id={`${id}-language`} {...form.register('language')}>
                  <NativeSelectOption value="de" lang="de">
                    {translate('language-name-de')}
                  </NativeSelectOption>
                  <NativeSelectOption value="en" lang="en">
                    {translate('language-name-en')}
                  </NativeSelectOption>
                </NativeSelect>
              </Field>
              {(sections.length > 0 || errors.sectionId) && (
                <Field data-invalid={errors.sectionId ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-sectionId`}>{translate('member-section')}</FieldLabel>
                  <NativeSelect
                    id={`${id}-sectionId`}
                    aria-invalid={errors.sectionId ? true : undefined}
                    aria-describedby={`${id}-sectionId-hint${errors.sectionId ? ` ${id}-sectionId-error` : ''}`}
                    {...form.register('sectionId', { setValueAs: (value) => (value === '' || value === null ? null : Number(value)) })}
                  >
                    <NativeSelectOption value="">{translate('member-section-none')}</NativeSelectOption>
                    {sections.map((section) => (
                      <NativeSelectOption key={section.id} value={section.id}>
                        {section.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldDescription id={`${id}-sectionId-hint`}>{translate('member-section-hint')}</FieldDescription>
                  {errorOf('sectionId')}
                </Field>
              )}
              {member && (
                <>
                  <Field orientation="horizontal" data-invalid={errors.active ? true : undefined}>
                    {checkbox('active', {
                      'aria-describedby': `${id}-active-hint${errors.active ? ` ${id}-active-error` : ''}`,
                      'aria-invalid': errors.active ? true : undefined,
                    })}
                    <FieldLabel htmlFor={`${id}-active`}>{translate('member-active')}</FieldLabel>
                  </Field>
                  <FieldDescription id={`${id}-active-hint`}>{translate('member-active-hint')}</FieldDescription>
                  {errorOf('active')}
                  <Field orientation="horizontal" data-invalid={errors.organizer ? true : undefined}>
                    {checkbox('organizer', {
                      'aria-describedby': `${id}-organizer-hint${errors.organizer ? ` ${id}-organizer-error` : ''}`,
                      'aria-invalid': errors.organizer ? true : undefined,
                    })}
                    <FieldLabel htmlFor={`${id}-organizer`}>{translate('member-organizer')}</FieldLabel>
                  </Field>
                  <FieldDescription id={`${id}-organizer-hint`}>{translate('member-organizer-hint')}</FieldDescription>
                  {errorOf('organizer')}
                </>
              )}
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {translate('member-save')}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate({ to: '/members' })}>
                  {translate('member-cancel')}
                </Button>
              </div>
              <div role="alert">{refusal && <Alert variant="error">{refusal}</Alert>}</div>
            </FieldGroup>
          </fieldset>
        </form>
      </Section>
      {member && (
        <DeleteMember
          key={member.id}
          member={member}
          locked={isSubmitting}
          onCountdown={setDeleting}
          onDeleted={() => done({ deleted: `${member.firstName} ${member.lastName}` })}
          onRefused={setRefusal}
        />
      )}
    </>
  )
}
