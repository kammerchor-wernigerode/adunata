import type { Translate } from './translate'

export type Position = 'at-start' | 'within'

export function withProbable<Text extends string | undefined>(text: Text, probable: boolean, position: Position, translate: Translate): Text | string {
  return probable && text ? translate(`probable-${position}`, { value: text }) : text
}
