import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { addSection, changeSection, getListMembersQueryKey, getListSectionsQueryKey } from '@/api/generated/api'
import type { Section as EnsembleSection, FieldError as ServerFieldError, SectionChange } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { Translate } from '@/l10n/translate'
import { useTranslate } from '@/l10n/translate'
import { finished } from '@/lib/succeeded'
import { DeleteSection } from './DeleteSection'

function nameErrorMessage(translate: Translate, error: ServerFieldError): string {
  switch (error.code) {
    case 'required':
      return translate('error-field-required')
    case 'tooLong':
      return translate('error-field-too-long')
    case 'taken':
      return translate('error-section-taken', { conflict: error.conflict ?? '' })
    default:
      return translate('error-unexpected')
  }
}

/** The form that adds a section or, given one, renames it. `onDeleted` learns that the server deleted the section, before the list opens. */
export function SectionForm({ section, onDeleted }: { section?: EnsembleSection; onDeleted?: () => void }) {
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [refusal, setRefusal] = useState('')
  const [deleting, setDeleting] = useState(false)
  const form = useForm<SectionChange>({ defaultValues: { name: section?.name ?? '' } })
  const { errors, isSubmitting } = form.formState
  const focusAfterSave = useRef(false)

  useEffect(() => {
    if (isSubmitting || !focusAfterSave.current) return
    form.setFocus('name')
    focusAfterSave.current = false
  }, [isSubmitting, form])

  async function done(state: { saved: string } | { deleted: string; deletedMembers: number }) {
    if ('deleted' in state) await queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
    await queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() })
    await navigate({ to: '/settings/sections', state })
  }

  async function saveOrRefuse(values: SectionChange) {
    if (!(await finished(() => save(values)))) setRefusal(translate('error-unexpected'))
  }

  async function save(values: SectionChange) {
    setRefusal('')
    const result = section ? await changeSection(section.id, values) : await addSection(values)
    if (result.status === 200 || result.status === 201) return done({ saved: result.data.name })
    if (result.status === 422) {
      const [error] = result.data.errors
      if (error) {
        form.setError('name', { type: 'server', message: nameErrorMessage(translate, error) })
        focusAfterSave.current = true
      }
      return
    }
    if (result.status === 401) return navigate({ to: '/sign-in' })
    setRefusal(translate('error-unexpected'))
  }

  return (
    <>
      <Section>
        <form noValidate onSubmit={(event) => form.handleSubmit(saveOrRefuse)(event)}>
          <fieldset disabled={isSubmitting || deleting} className="contents">
            <FieldGroup>
              <Field data-invalid={errors.name ? true : undefined}>
                <FieldLabel htmlFor={`${id}-name`}>{translate('section-name')}</FieldLabel>
                <Input
                  id={`${id}-name`}
                  autoComplete="off"
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? `${id}-name-error` : undefined}
                  {...form.register('name')}
                />
                <FieldError id={`${id}-name-error`} errors={errors.name ? [{ message: errors.name.message }] : []} />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {translate('member-save')}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate({ to: '/settings/sections' })}>
                  {translate('member-cancel')}
                </Button>
              </div>
              <div role="alert">{refusal && <Alert variant="error">{refusal}</Alert>}</div>
            </FieldGroup>
          </fieldset>
        </form>
      </Section>
      {section && (
        <DeleteSection
          key={section.id}
          section={section}
          locked={isSubmitting}
          onCountdown={setDeleting}
          onDeleted={(count) => {
            onDeleted?.()
            return done({ deleted: section.name, deletedMembers: count })
          }}
        />
      )}
    </>
  )
}
