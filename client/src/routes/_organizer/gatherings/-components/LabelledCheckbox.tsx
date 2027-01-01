import { Checkbox } from '@/components/ui/checkbox'
import { FieldDescription } from '@/components/ui/field'

type Props = {
  id: string
  part?: string
  label: string
  accessibleName?: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function LabelledCheckbox({ id, part, label, accessibleName, hint, checked, disabled, onChange }: Props) {
  return (
    <div data-part={part}>
      <div className="flex items-center gap-3">
        <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next === true)} aria-label={accessibleName} aria-describedby={hint ? `${id}-hint` : undefined} />
        <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 items-center py-2 wrap-anywhere">
          {label}
        </label>
      </div>
      {hint && (
        <FieldDescription id={`${id}-hint`} className="pl-8">
          {hint}
        </FieldDescription>
      )}
    </div>
  )
}
