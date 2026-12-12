import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'

const item =
  'underline-offset-6 aria-[current=page]:font-semibold aria-[current=page]:decoration-primary aria-[current=page]:decoration-2'

export function OrganizerNavigation() {
  const translate = useTranslate()
  const onProject = useRouterState({ select: (state) => state.location.pathname.startsWith('/projects') })
  return (
    <nav aria-label={translate('nav-label')}>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        <li>
          <Link to="/gatherings" className={item} aria-current={onProject ? 'page' : undefined}>
            {translate('nav-gatherings')}
          </Link>
        </li>
        <li>
          <Link to="/members" className={item}>
            {translate('nav-members')}
          </Link>
        </li>
        <li>
          <Link to="/settings/sections" className={item}>
            {translate('nav-settings')}
          </Link>
        </li>
      </ul>
    </nav>
  )
}
