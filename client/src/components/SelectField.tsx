import { useRef, useState, type RefCallback } from 'react'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCoarsePointer } from '@/hooks/useCoarsePointer'

const noValue = 'none:'

type Option = { value: string; label: string; lang?: string }

type SelectFieldProps = {
  id: string
  label: string
  options: Option[]
  value: string
  onChange: (value: string) => void
  onPickShown?: () => void
  ref?: RefCallback<HTMLElement>
  disabled?: boolean
  onPage?: boolean
  'aria-invalid'?: true
  'aria-describedby'?: string
}

export function SelectField({ label, options, value, onChange, onPickShown, onPage = false, ...control }: SelectFieldProps) {
  const coarsePointer = useCoarsePointer()
  const [open, setOpen] = useState(false)
  const eventOnShown = useRef(false)

  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next && eventOnShown.current) onPickShown?.()
  }

  function notingEvents(onShown: boolean) {
    const note = () => {
      eventOnShown.current = onShown
    }
    return { onPointerUp: note, onClick: note, onKeyDown: note }
  }

  if (coarsePointer) {
    return (
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)} className={onPage ? '*:data-[slot=native-select]:bg-background' : undefined} {...control}>
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value} lang={option.lang}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    )
  }

  return (
    <Select open={open} onOpenChange={changeOpen} value={value || noValue} onValueChange={(chosen) => onChange(chosen === noValue ? '' : chosen)}>
      <SelectTrigger className={onPage ? 'bg-background' : undefined} {...control}>
        <SelectValue lang={options.find((option) => option.value === value)?.lang} />
      </SelectTrigger>
      <SelectContent aria-label={label} {...notingEvents(false)}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value || noValue} lang={option.lang} {...(option.value === value && notingEvents(true))}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
