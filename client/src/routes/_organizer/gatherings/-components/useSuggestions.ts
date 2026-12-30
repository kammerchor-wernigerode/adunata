import { useState, type KeyboardEvent } from 'react'
import { suggestionsFor, type UsedValue } from './suggestions'

type Options = {
  id: string
  typed: string
  used: UsedValue[]
  chosen?: string[]
  onChoose: (value: string) => void
}

export type Suggestions = {
  id: string
  shown: string[]
  marked: string | undefined
  close: () => void
  choose: (value: string) => void
}

export function useSuggestions({ id, typed, used, chosen = [], onChoose }: Options) {
  const [opened, setOpened] = useState(false)
  const [lastMarked, setLastMarked] = useState<string>()
  const shown = opened ? suggestionsFor(typed, used, chosen) : []
  const open = shown.length > 0
  const markedAt = lastMarked === undefined ? -1 : shown.indexOf(lastMarked)
  const marked = shown[markedAt]

  function show(opens: boolean) {
    setOpened(opens)
    setLastMarked(undefined)
  }

  function choose(value: string) {
    show(false)
    onChoose(value)
  }

  function takeKey(event: KeyboardEvent): boolean {
    if (event.nativeEvent.isComposing) return false
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault()
      return true
    }
    if (event.key === 'Escape' || (event.key === 'Enter' && marked === undefined)) {
      show(false)
      return false
    }
    if (!open) return false
    const modified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey
    if (event.key === 'Enter' && marked !== undefined) choose(marked)
    else if (event.key === 'ArrowDown' && !modified) setLastMarked(shown[(markedAt + 1) % shown.length])
    else if (event.key === 'ArrowUp' && !modified) setLastMarked(shown.at(markedAt < 0 ? -1 : markedAt - 1))
    else return false
    event.preventDefault()
    return true
  }

  const suggestions: Suggestions = { id, shown, marked, close: () => show(false), choose }
  const comboboxProps = {
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': open,
    'aria-controls': open ? listId(id) : undefined,
    'aria-activedescendant': marked === undefined ? undefined : optionId(id, markedAt),
  } as const
  return { suggestions, comboboxProps, open: () => show(true), close: () => show(false), takeKey }
}

export function listId(id: string) {
  return `${id}-suggestions`
}

export function optionId(id: string, index: number) {
  return `${listId(id)}-${index}`
}
