import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

type PagingProps = { page: number; pages: number; onTurn: (page: number) => void }

/** Turns the pages of a list, from the first page 1 to the last. It hides itself when the list fits on one page. */
export function Paging({ page, pages, onTurn }: PagingProps) {
  const translate = useTranslate()
  if (pages <= 1) return null
  return (
    <nav aria-label={translate('paging-label')} className="flex flex-wrap items-center gap-3">
      <Button variant="outline" disabled={page === 1} onClick={() => onTurn(page - 1)}>
        {translate('paging-previous')}
      </Button>
      <span>{translate('paging-page', { page, pages })}</span>
      <Button variant="outline" disabled={page === pages} onClick={() => onTurn(page + 1)}>
        {translate('paging-next')}
      </Button>
    </nav>
  )
}
