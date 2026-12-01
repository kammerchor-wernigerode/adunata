/** The width that a label of a day takes above a presence bar, gap included, in rem. */
const labelWidth = 1.5

/** The indexes of the days that get a label above a presence bar of the given width in rem. Up to 7 days each day has one. A longer gathering labels its first day, each Monday and its last day. The first and the last day always keep their label, and a Monday loses its label when it would touch one that shows. */
export function chooseDayLabels(days: Date[], width: number): number[] {
  if (days.length <= 7) return days.map((_, index) => index)
  const centre = (index: number) => ((index + 0.5) * width) / days.length
  const last = days.length - 1
  const chosen = [0]
  let previous = 0
  for (const [index, day] of days.entries()) {
    const room = centre(index) - centre(previous) >= labelWidth && centre(last) - centre(index) >= labelWidth
    if (index > 0 && index < last && day.getDay() === 1 && room) {
      chosen.push(index)
      previous = index
    }
  }
  return [...chosen, last]
}

export { labelWidth }
