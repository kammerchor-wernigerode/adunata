import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { SuggestionList } from './SuggestionList'
import type { UsedValue } from './suggestions'
import { useSuggestions } from './useSuggestions'

type Props = Omit<ComponentProps<typeof Input>, 'id' | 'value' | 'onChange' | 'onBlur'> & {
  id: string
  value: string
  used: UsedValue[]
  onChange: (title: string) => void
  onBlur: () => void
}

export function TitleInput({ id, value, used, onChange, onBlur, ...props }: Props) {
  const { suggestions, comboboxProps, open, close, takeKey } = useSuggestions({ id, typed: value, used, onChoose: onChange })
  return (
    <SuggestionList suggestions={suggestions}>
      <Input
        {...props}
        {...comboboxProps}
        id={id}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          open()
          onChange(event.target.value)
        }}
        onKeyDown={takeKey}
        onBlur={() => {
          close()
          onBlur()
        }}
      />
    </SuggestionList>
  )
}
