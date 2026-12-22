import { useLegalLinks } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'

type ShownName = { text: string; ofProduct: boolean }

/** The name that header and browser tab show: the name of the ensemble when the operator set one, otherwise the product name, and nothing while the instance has not answered yet. A failed request shows the product name at once rather than after every retry. `ofProduct` tells the two apart, because an ensemble may bear the name of the product. */
export function useShownName(): ShownName | undefined {
  const translate = useTranslate()
  const legalLinks = useLegalLinks()
  if (legalLinks.isPending && legalLinks.failureCount === 0) return undefined
  const ensembleName = legalLinks.data?.data.ensembleName
  return ensembleName ? { text: ensembleName, ofProduct: false } : { text: translate('product-name'), ofProduct: true }
}
