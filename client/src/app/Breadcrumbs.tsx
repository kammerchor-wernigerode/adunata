import { Link } from '@tanstack/react-router'
import { ArrowLeftIcon } from 'lucide-react'
import { Fragment } from 'react'
import { useBreadcrumbs } from '@/app/useBreadcrumbs'
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { useTranslate } from '@/l10n/translate'
import { sectionsSearch, useMemberList } from '@/roster/memberListStore'

const hiddenOnNarrowPage = '@max-reading/page:hidden'

export function Breadcrumbs() {
  const translate = useTranslate()
  const breadcrumbs = useBreadcrumbs()
  const keptSections = useMemberList(({ sections }) => sections)
  if (breadcrumbs.length === 0) return null
  const levelAbove = breadcrumbs.findLast(({ isPageItself }) => !isPageItself)
  return (
    <Breadcrumb aria-label={translate('breadcrumbs-label')}>
      <BreadcrumbList>
        {breadcrumbs.map((breadcrumb, index) => {
          const { to, params, label, isPageItself } = breadcrumb
          return (
            <Fragment key={to}>
              {index > 0 && <BreadcrumbSeparator className={hiddenOnNarrowPage} />}
              <BreadcrumbItem className={breadcrumb === levelAbove ? undefined : hiddenOnNarrowPage}>
                {isPageItself ? (
                  label
                ) : (
                  <Link
                    to={to}
                    params={params}
                    search={to === '/members' ? sectionsSearch(keptSections) : undefined}
                    activeOptions={{ exact: true }}
                    className="py-1 @max-reading/page:inline-flex @max-reading/page:min-h-11 @max-reading/page:items-center @max-reading/page:gap-1.5"
                  >
                    <ArrowLeftIcon className="hidden size-4 shrink-0 @max-reading/page:block" />
                    {label}
                  </Link>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
