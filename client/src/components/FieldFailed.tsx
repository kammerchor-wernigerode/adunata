import { type ComponentProps, useId } from 'react'
import { AlertRegion } from '@/components/AlertRegion'
import { LoadFailed } from '@/components/LoadFailed'
import { Field, FieldTitle } from '@/components/ui/field'
import { useTranslate } from '@/l10n/translate'

type FieldFailedProps = { failed: boolean; name: string } & Pick<ComponentProps<typeof LoadFailed>, 'retry' | 'focusAfterwards'>

export function FieldFailed({ failed, name, retry, focusAfterwards }: FieldFailedProps) {
  const id = useId()
  const translate = useTranslate()
  return (
    <>
      <AlertRegion className="sr-only">{failed && `${name}: ${translate('error-unexpected')}`}</AlertRegion>
      {failed && (
        <Field aria-labelledby={id}>
          <FieldTitle id={id}>{name}</FieldTitle>
          <LoadFailed retry={retry} focusAfterwards={focusAfterwards} announcedElsewhere />
        </Field>
      )}
    </>
  )
}
