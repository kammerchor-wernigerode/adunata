import { cn } from 'cn'

type TextWithRoomProps = { className?: string; room: string; children: string }

export function TextWithRoom({ className, room, children }: TextWithRoomProps) {
  return (
    <span data-room={room} className={cn('grid tabular-nums after:invisible after:col-start-1 after:row-start-1 after:content-[attr(data-room)]', className)}>
      <span className="col-start-1 row-start-1">{children}</span>
    </span>
  )
}
