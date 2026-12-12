import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'

type Props = {
  period: ReturnType<typeof useWithdrawPeriod>
  label: string
  undoLabel: string
  accessibleLabel?: string
  disabled: boolean
}

/** The button that deletes or removes and withdraws the action, the button that stops the time during the withdraw period and a hidden region that speaks each stop and run on. `undoLabel` names what the button withdraws. `accessibleLabel` replaces `label` for a screen reader where `label` alone leaves out whom it concerns, as hidden text, so the visible label still stands in the content of the button. */
export function WithdrawButtons({ period, label, undoLabel, accessibleLabel, disabled }: Props) {
  const translate = useTranslate()
  const { left, counting, paused, toggle, togglePause } = period
  const [announcement, setAnnouncement] = useState('')
  const [wasCounting, setWasCounting] = useState(counting)
  if (wasCounting !== counting) {
    setWasCounting(counting)
    setAnnouncement('')
  }

  function pauseOrResume() {
    setAnnouncement(translate(paused ? 'withdraw-resumed' : 'withdraw-paused'))
    togglePause()
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={toggle}
          className="relative h-auto min-h-11 max-w-full overflow-hidden py-2 whitespace-normal"
        >
          {counting ? (
            <>
              {undoLabel} <span aria-hidden="true">({left})</span>
              <span
                aria-hidden="true"
                style={{ animationPlayState: paused ? 'paused' : 'running' }}
                className="absolute bottom-0 left-0 h-0.75 w-full origin-left animate-drain bg-primary motion-reduce:animate-none forced-colors:hidden"
              />
            </>
          ) : accessibleLabel ? (
            <>
              <span aria-hidden="true">{label}</span>
              <span className="sr-only">{accessibleLabel}</span>
            </>
          ) : (
            label
          )}
        </Button>
        {counting && (
          <Button type="button" variant="outline" onClick={pauseOrResume} className="h-auto min-h-11 max-w-full py-2 whitespace-normal">
            {translate(paused ? 'withdraw-resume' : 'withdraw-pause')}
          </Button>
        )}
      </div>
      <div role="status" className="sr-only">
        {announcement}
      </div>
    </>
  )
}
