import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useState, type BaseSyntheticEvent } from 'react'
import { useForm } from 'react-hook-form'
import { addSection, changeSection, getListMembersQueryKey, getListSectionsQueryKey, useListMembers, useListSections } from '@/api/generated/api'
import { AddSectionBody } from '@/api/generated/api.zod'
import type { Section as EnsembleSection, SectionChange } from '@/api/generated/model'
import { ActionBar } from '@/components/ActionBar'
import { ActionButton } from '@/components/ActionButton'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { errorOfRefusal, formTexts, messageOfAnswer, messageOfError } from '@/lib/refusal'
import { schemaResolver } from '@/lib/schemaCheck'
import { cn } from '@/lib/utils'
import { clearStoredChoices } from '@/participation/invite/storedChoices'
import { DeleteSection } from './DeleteSection'
import { MembersField, type Ticks } from './MembersField'

const texts = { ...formTexts, 'name.taken': 'error-section-taken', gone: 'error-section-deleted' }

/** The form that adds a section or, given one, renames it, and stores the members ticked in its list "Members" with the name. While the list does not show, a save stores only the name, and the ticks return with the list. */
export function SectionForm({ titleId, section, onDeleteQuestionChange }: { titleId: string; section?: EnsembleSection; onDeleteQuestionChange?: (open: boolean) => void }) {
  const failedToLoad = useFailedToLoad()
  const id = useId()
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [ticks, setTicks] = useState<Ticks>({})
  const form = useForm<SectionChange>({
    defaultValues: { name: section?.name ?? '' },
    resolver: schemaResolver(AddSectionBody),
    shouldFocusError: false,
  })
  const { errors } = form.formState
  const { action, pending, failure, submit: run, reset } = useSubmission()
  const nameMessage = messageOfError('name', errors.name, texts)
  const focusAfterSave = useFocusAfterSave(pending)
  const membersQuery = useListMembers()
  const sectionsQuery = useListSections()
  const failed = failedToLoad(membersQuery) || failedToLoad(sectionsQuery)
  const members = failed ? undefined : loadedData(membersQuery)
  const sections = failed ? undefined : loadedData(sectionsQuery)
  const listed = members && sections && members.length > 0 ? members : []
  const showsMembers = listed.length > 0
  const changed = listed.filter((member) => member.id in ticks && ticks[member.id] !== (section !== undefined && member.sectionId === section.id))

  async function done(state: { saved: string } | { deleted: string; deletedMembers: number }) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() }),
      queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) }),
    ])
    await navigate({ to: '/settings/sections', state, replace: 'deleted' in state })
  }

  function tickedIds(on: boolean) {
    return changed.filter((member) => ticks[member.id] === on).map((member) => member.id)
  }

  function submit(event: BaseSyntheticEvent) {
    focusAfterSave.press(`${id}-save`)
    return form.handleSubmit((values) => run(() => save(values), `${id}-save`), focusName)(event)
  }

  function focusName() {
    reset()
    focusAfterSave.focus(`${id}-name`)
  }

  async function save(values: SectionChange): Promise<Outcome> {
    const change = { ...values, memberIds: tickedIds(true), removedMemberIds: tickedIds(false) }
    const result = section ? await changeSection(section.id, change) : await addSection(change)
    await shownLongEnough()
    if (result.status === 200 || result.status === 201) {
      await done({ saved: result.data.name })
      return true
    }
    if (result.status === 422) {
      const refused = result.data.errors.find((error) => error.field === 'name')
      if (refused) {
        form.setError('name', errorOfRefusal(refused))
        focusAfterSave.focus(`${id}-name`)
        return true
      }
    }
    if (result.status === 401) {
      clearStoredChoices()
      await navigate({ to: '/sign-in' })
      return true
    }
    return messageOfAnswer(result, texts)
  }

  return (
    <>
      <form noValidate data-slot={failed ? undefined : 'sections'} className="flex flex-col gap-4" onSubmit={submit}>
        <div className="flex flex-col">
          <div className="flex flex-col gap-4">
            <fieldset disabled={pending} className="contents">
              <Section endedByBar={!showsMembers} className={cn(!showsMembers && 'pb-4')}>
                <FieldGroup>
                  <Field data-invalid={errors.name ? true : undefined}>
                    <FieldLabel htmlFor={`${id}-name`}>{translate('section-name')}</FieldLabel>
                    <Input
                      id={`${id}-name`}
                      autoComplete="off"
                      aria-required="true"
                      aria-invalid={errors.name ? true : undefined}
                      aria-describedby={errors.name ? `${id}-name-error` : undefined}
                      {...form.register('name')}
                    />
                    <FieldError id={`${id}-name-error`} errors={nameMessage ? [{ message: translate(nameMessage.id, nameMessage.args) }] : []} />
                  </Field>
                </FieldGroup>
              </Section>
              {sections && showsMembers && <MembersField sectionId={section?.id} members={listed} sections={sections} ticks={ticks} onTicksChange={setTicks} />}
            </fieldset>
          </div>
          <ActionBar detached alert={failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}>
            <ActionButton id={`${id}-save`} action={action} runningText="running-save" type="submit">
              {translate('member-save')}
            </ActionButton>
            <Button type="button" variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" disabled={pending} onClick={() => navigate({ to: '/settings/sections' })}>
              {translate('member-cancel')}
            </Button>
          </ActionBar>
        </div>
        {failed && (
          <fieldset disabled={pending} className="contents">
            <LoadFailed
              retry={() => Promise.all([failedToLoad(membersQuery) && membersQuery.refetch(), failedToLoad(sectionsQuery) && sectionsQuery.refetch()])}
              focusAfterwards={titleId}
            />
          </fieldset>
        )}
      </form>
      {section && (
        <DeleteSection
          key={section.id}
          section={section}
          locked={pending}
          unsaved={changed.length > 0}
          onDeleted={(count) => done({ deleted: section.name, deletedMembers: count })}
          onQuestionChange={onDeleteQuestionChange}
        />
      )}
    </>
  )
}
