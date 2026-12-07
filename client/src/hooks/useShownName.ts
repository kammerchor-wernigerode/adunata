import { useLegalLinks } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'

/** The name that header and browser tab show: the name of the ensemble when the operator set one, otherwise the product name, and nothing while the instance has not answered yet. */
export function useShownName(): string | undefined {
  const translate = useTranslate()
  const legalLinks = useLegalLinks()
  if (legalLinks.isPending) return undefined
  return legalLinks.data?.data.ensembleName ?? translate('product-name')
}
