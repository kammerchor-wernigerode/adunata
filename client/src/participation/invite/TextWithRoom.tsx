type TextWithRoomProps = { room: string; children: string }

export function TextWithRoom({ room, children }: TextWithRoomProps) {
  return (
    <span data-room={room} className="grid tabular-nums after:invisible after:col-start-1 after:row-start-1 after:content-[attr(data-room)]">
      <span className="col-start-1 row-start-1">{children}</span>
    </span>
  )
}
