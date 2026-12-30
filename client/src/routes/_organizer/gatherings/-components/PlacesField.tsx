import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MouseEvent, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { type Message, useTranslate } from '@/l10n/translate'
import { commit, endsPlace, open, remove, type PlaceEntries } from './placeEntries'
import { CheckboxWithHint } from './CheckboxWithHint'
import { SuggestionList } from './SuggestionList'
import type { UsedValue } from './suggestions'
import { useSuggestions } from './useSuggestions'

/** Lets the form turn typed text into an entry before it saves and read the places with the typed text among them. */
export type PlacesFieldHandle = { commit: () => string[]; entered: () => string[] }

type Props = {
  id: string
  value: string[]
  used: UsedValue[]
  onChange: (places: string[]) => void
  probable: boolean
  onProbableChange: (probable: boolean) => void
  error?: string
  ref?: Ref<PlacesFieldHandle>
}

type Focus = { remove: number } | 'input' | 'box'

/** The places of a gathering as entries in one field. Comma, Enter, paste, leaving the field and saving turn typed text into entries. The checkbox below says that they are not fixed yet and waits for a place, also a typed one. */
export function PlacesField({ id, value, used, onChange, probable, onProbableChange, error, ref }: Props) {
  const translate = useTranslate()
  const [typed, setTyped] = useState('')
  const [openedAt, setOpenedAt] = useState<number | null>(null)
  const [note, setNote] = useState<Message>()
  const [status, setStatus] = useState<Message>()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef<PlaceEntries>({ places: value, typed, openedAt })
  const focus = useRef<Focus>(undefined)
  const pointer = useRef({ down: false, commitWaits: false })
  const list = useSuggestions({ id, typed, used, chosen: value, onChoose: choose })

  function apply(entries: PlaceEntries) {
    latest.current = entries
    if (entries.places !== value) onChange(entries.places)
    setTyped(entries.typed)
    setOpenedAt(entries.openedAt)
  }

  function say(message: Message) {
    setStatus(undefined)
    setTimeout(() => setStatus(message), 100)
  }

  function choose(place: string) {
    latest.current = { ...latest.current, typed: place }
    commitTyped()
  }

  function commitTyped(): PlaceEntries {
    pointer.current.commitWaits = false
    list.close()
    const { entries, added, doubled } = commit(latest.current)
    apply(entries)
    if (doubled.length) {
      const line = { id: 'gathering-place-duplicate', args: { place: doubled.join(', ') } }
      setNote(line)
      say(line)
    } else if (added.length) {
      say({ id: 'gathering-places-added', args: { places: added.join(', ') } })
    }
    return entries
  }

  useImperativeHandle(ref, () => ({ commit: () => commitTyped().places, entered: () => commit(latest.current).entries.places }))

  useEffect(() => {
    const down = () => (pointer.current.down = true)
    const cancel = () => (pointer.current.down = false)
    const up = () => {
      pointer.current.down = false
      if (pointer.current.commitWaits)
        setTimeout(() => {
          if (pointer.current.commitWaits) commitTyped()
        })
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointercancel', cancel, true)
    document.addEventListener('pointerup', up, true)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointercancel', cancel, true)
      document.removeEventListener('pointerup', up, true)
    }
  })

  useLayoutEffect(() => {
    latest.current = { places: value, typed, openedAt }
    const target = focus.current
    focus.current = undefined
    if (target === 'input') input.current?.focus()
    else if (target === 'box') box.current?.focus()
    else if (target) box.current?.querySelectorAll<HTMLButtonElement>('[data-remove]')[target.remove]?.focus()
  })

  useEffect(() => {
    const field = box.current
    const focusInput = (event: Event) => {
      if (event.target === field) input.current?.focus()
    }
    field?.addEventListener('click', focusInput)
    return () => field?.removeEventListener('click', focusInput)
  }, [])

  function reopen(place: string) {
    const committed = commitTyped()
    const opened = open(committed, committed.places.indexOf(place))
    if (opened) {
      apply(opened.entries)
      say({ id: 'gathering-place-opened', args: { place: opened.place } })
    }
    focus.current = 'input'
  }

  function removePlace(place: string, event: MouseEvent) {
    const { entries, index } = remove(commitTyped(), place)
    apply(entries)
    say({ id: 'gathering-place-removed', args: { place } })
    focus.current = entries.places.length ? { remove: Math.min(index, entries.places.length - 1) } : event.detail === 0 ? 'input' : 'box'
  }

  const hasPlace = value.length > 0 || typed.trim() !== ''
  const described = [`${id}-hint`, `${id}-keys`, error ? `${id}-error` : ''].filter(Boolean).join(' ')

  return (
    <>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel id={`${id}-label`} htmlFor={id}>
          {translate('gathering-places')}
        </FieldLabel>
        <SuggestionList suggestions={list.suggestions}>
          <div
            ref={box}
            role="group"
            aria-labelledby={`${id}-label`}
            tabIndex={-1}
            className="flex min-h-11 min-w-0 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-2 py-1.25 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring has-[input:disabled]:cursor-not-allowed has-[input:disabled]:border-border has-[input:disabled]:bg-border forced-colors:has-[input:disabled]:border-[GrayText] has-aria-invalid:border-2 has-aria-invalid:border-destructive"
          >
            <ul aria-label={translate('gathering-places-chosen')} className="contents">
              {value.map((place) => (
                <li
                  key={place}
                  className="inline-flex max-w-full min-w-0 items-start rounded-md border border-input bg-selected pl-2 forced-colors:border-[CanvasText]"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={translate('gathering-place-change', { place })}
                    onClick={() => reopen(place)}
                    className="h-auto min-h-8 min-w-8 shrink cursor-text justify-start rounded-sm border-0 px-0 py-1 text-left font-normal whitespace-normal wrap-anywhere hover:bg-transparent disabled:bg-transparent disabled:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                  >
                    {place}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    data-remove
                    aria-label={translate('gathering-place-remove', { place })}
                    onClick={(event) => removePlace(place, event)}
                    className="rounded-md text-lg leading-none text-muted-foreground hover:bg-transparent hover:text-foreground disabled:border-transparent disabled:bg-transparent pointer-coarse:size-11"
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ul>
            <Input
              ref={input}
              {...list.comboboxProps}
              id={id}
              autoComplete="off"
              enterKeyHint="enter"
              aria-invalid={error ? true : undefined}
              aria-describedby={described}
              value={typed}
              onChange={(event) => {
                setNote(undefined)
                list.open()
                const entries = { ...latest.current, typed: event.target.value }
                latest.current = entries
                setTyped(entries.typed)
                if (endsPlace(entries)) commitTyped()
                else onChange(entries.places)
              }}
              onKeyDown={(event) => {
                if (list.takeKey(event)) return
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && typed.trim()) {
                  event.preventDefault()
                  commitTyped()
                }
                const last = value.at(-1)
                if (event.key === 'Backspace' && !event.repeat && !typed && last !== undefined) {
                  event.preventDefault()
                  reopen(last)
                }
              }}
              onBlur={() => {
                list.close()
                if (!document.hasFocus()) return
                if (pointer.current.down) pointer.current.commitWaits = true
                else commitTyped()
              }}
              className="h-8 min-w-32 flex-[1_1_8rem] rounded-none border-0 bg-transparent px-1 py-0 read-only:bg-transparent focus-visible:outline-none aria-invalid:border-0"
            />
          </div>
        </SuggestionList>
        <FieldDescription id={`${id}-hint`}>{translate('gathering-places-hint')}</FieldDescription>
        {note && (
          <p aria-hidden="true" className="text-sm text-muted-foreground">
            {translate(note.id, note.args)}
          </p>
        )}
        <div className="contents">
          <p id={`${id}-keys`} className="sr-only">
            {translate('gathering-places-keys')}
          </p>
          <p role="status" className="sr-only">
            {status && translate(status.id, status.args)}
          </p>
        </div>
        <FieldError id={`${id}-error`} errors={error ? [{ message: error }] : []} />
      </Field>
      <CheckboxWithHint
        id={`${id}-probable`}
        label={translate('gathering-places-probable')}
        hint={translate('gathering-places-probable-hint')}
        checked={hasPlace && probable}
        disabled={!hasPlace}
        onChange={onProbableChange}
      />
    </>
  )
}
