import { Search } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

type SearchFieldProps = { label: string; placeholder?: string; value: string; onChange: (value: string) => void; className?: string }

function onMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform)
}

/** A search field with a magnifier, named by its label, which also serves as placeholder unless `placeholder` names a shorter one. ⌘ K on macOS and Ctrl K elsewhere focus it. A page with a pointer and a wide container shows the hint of the shortcut, which screen readers skip. */
export function SearchField({ label, placeholder = label, value, onChange, className }: SearchFieldProps) {
  const translate = useTranslate()
  const input = useRef<HTMLInputElement>(null)
  const mac = onMac()

  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (!(mac ? event.metaKey : event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', focus)
    return () => document.removeEventListener('keydown', focus)
  }, [mac])

  return (
    <div className={cn('relative max-w-field', className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-9 pr-16 @max-columns/page:pr-3 [@media(hover:none)]:pr-3 [&::-webkit-search-cancel-button]:appearance-none"
      />
      <kbd
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border px-1.5 font-sans text-xs text-muted-foreground @max-columns/page:hidden [@media(hover:none)]:hidden"
      >
        {mac ? '⌘ K' : translate('search-shortcut')}
      </kbd>
    </div>
  )
}
