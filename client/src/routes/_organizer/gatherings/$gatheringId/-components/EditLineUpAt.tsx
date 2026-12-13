import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

/** The link that opens the page "Line-up at this gathering". */
export function EditLineUpAt({ gatheringId }: { gatheringId: number }) {
  const translate = useTranslate()
  return (
    <Button asChild variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal wrap-anywhere">
      <Link to="/gatherings/$gatheringId/line-up" params={{ gatheringId: String(gatheringId) }}>
        {translate('taken-out-edit')}
      </Link>
    </Button>
  )
}
