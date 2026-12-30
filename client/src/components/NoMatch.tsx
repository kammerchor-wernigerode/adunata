import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

export function NoMatch({ message, onReset }: { message: string; onReset: () => void }) {
  const translate = useTranslate()
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="max-w-reading wrap-anywhere text-muted-foreground">{message}</p>
      <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal" onClick={onReset}>
        {translate('reset-search-and-filters')}
      </Button>
    </div>
  )
}
