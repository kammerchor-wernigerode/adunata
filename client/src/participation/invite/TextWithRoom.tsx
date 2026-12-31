import { cn } from 'cn'

type TextWithRoomProps = { className?: string; rooms: string[]; children: string }

export function TextWithRoom({ className, rooms, children }: TextWithRoomProps) {
  return (
    <span className={cn('grid tabular-nums', className)}>
      <span className="col-start-1 row-start-1">{children}</span>
      {rooms.map((room) => (
        <span key={room} data-room={room} className="invisible col-start-1 row-start-1 after:content-[attr(data-room)]" />
      ))}
    </span>
  )
}
