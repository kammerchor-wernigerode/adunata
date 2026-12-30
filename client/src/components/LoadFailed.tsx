import { ActionButton } from '@/components/ActionButton'
import { Alert, AlertAction } from '@/components/ui/alert'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad, isGone } from '@/lib/source'
import { resultRendered } from '@/lib/resultRendered'

export const lastStateId = 'last-state'

type Reloaded = Parameters<typeof failedToLoad>[0] | false

type LoadFailedProps = { kind?: 'error' | 'warning'; retry: () => Promise<Reloaded | Reloaded[]>; focusAfterwards: string; alsoReloads?: string[]; announcedElsewhere?: boolean }

export function LoadFailed({ kind = 'error', retry, focusAfterwards, alsoReloads, announcedElsewhere }: LoadFailedProps) {
  const translate = useTranslate()
  const id = buttonIdOf(focusAfterwards)
  const { action, retry: run } = useRetry(id, (alsoReloads ?? []).map(buttonIdOf), buttonIdOf(lastStateId))

  async function reload(mayMoveFocus: () => boolean) {
    const loaded = loadedAgain(await retry())
    if (loaded) {
      await resultRendered()
      if (mayMoveFocus()) focusHeading()
    }
    return loaded
  }

  function focusHeading() {
    const heading = document.getElementById(focusAfterwards) ?? shownMainHeading()
    if (heading && (document.activeElement?.id === id || focusRestsOn(heading))) heading.focus()
  }

  return (
    <Alert variant={kind}>
      <p aria-hidden={announcedElsewhere}>{translate(kind === 'warning' ? 'error-last-state' : 'error-unexpected')}</p>
      <AlertAction>
        <ActionButton id={id} action={action} runningText="running-load" type="button" variant="outline" onClick={() => run(reload)}>
          {translate('error-retry')}
        </ActionButton>
      </AlertAction>
    </Alert>
  )
}

function shownMainHeading() {
  return [...document.querySelectorAll<HTMLElement>('main h1')].find((heading) => !heading.closest('[hidden]'))
}

function buttonIdOf(headingId: string) {
  return `${headingId}-retry`
}

function loadedAgain(result: Reloaded | Reloaded[]): boolean {
  if (Array.isArray(result)) return result.every(loadedAgain)
  return result === false || isGone(result) || !failedToLoad(result)
}
