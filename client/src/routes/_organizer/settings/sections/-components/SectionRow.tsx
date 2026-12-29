import { Link } from '@tanstack/react-router'
import type { Direction, Section } from '@/api/generated/model'
import { RunningTextSwap } from '@/components/RunningTextSwap'
import type { ActionState } from '@/hooks/actionStore'
import { useActionSign } from '@/hooks/useActionSign'
import { useTranslate } from '@/l10n/translate'
import { MoveButton } from './MoveButton'

type SectionRowProps = {
  section: Section
  memberCount: number
  first: boolean
  last: boolean
  buttonId: (direction: Direction) => string
  action: ActionState | undefined
  onMove: (direction: Direction) => void
}

export function SectionRow({ section, memberCount, first, last, buttonId, action, onMove }: SectionRowProps) {
  const translate = useTranslate()
  const up = useActionSign(buttonId('up'), action)
  const down = useActionSign(buttonId('down'), action)

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1 gap-y-1 px-4 py-1.5 @columns/list:grid-cols-[minmax(12rem,20rem)_minmax(0,1fr)_auto_auto] @columns/list:gap-x-3">
      <Link
        to="/settings/sections/$sectionId"
        params={{ sectionId: String(section.id) }}
        className="col-start-1 row-start-1 min-w-0 font-medium wrap-anywhere"
      >
        {section.name}
      </Link>
      <span className="col-start-1 row-start-2 text-sm text-muted-foreground @columns/list:col-start-2 @columns/list:row-start-1">
        <RunningTextSwap saysText={up.saysText || down.saysText} runningText="running-save">
          {translate('sections-member-count', { count: memberCount })}
        </RunningTextSwap>
      </span>
      <MoveButton id={buttonId('up')} direction="up" name={section.name} sign={up} atEnd={first} onPress={() => onMove('up')} />
      <MoveButton id={buttonId('down')} direction="down" name={section.name} sign={down} atEnd={last} onPress={() => onMove('down')} />
    </li>
  )
}
