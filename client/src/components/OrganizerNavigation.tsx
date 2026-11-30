import { Link } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'

const item =
  'rounded-sm text-inherit underline-offset-4 decoration-2 aria-[current=page]:font-semibold'

export function OrganizerNavigation() {
  const translate = useTranslate()
  return (
    <nav aria-label={translate('nav-label')}>
      <ul className="flex flex-wrap gap-4">
        <li>
          <Link to="/gatherings" className={item}>
            {translate('nav-gatherings')}
          </Link>
        </li>
        <li>
          <Link to="/members" className={item}>
            {translate('nav-members')}
          </Link>
        </li>
      </ul>
    </nav>
  )
}
