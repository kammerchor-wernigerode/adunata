import type { ErrorOption, FieldError } from 'react-hook-form'
import type { ErrorCode, FieldError as ServerFieldError } from '@/api/generated/model'
import type { Message } from '@/l10n/translate'
import { orFallback } from '@/lib/succeeded'

export type Refusal = { field: string; code: string; conflict?: string | null }

type Text = string | Message

export type Texts = { gone?: Text; notAccepted?: Text } & Partial<Record<string, Text>>

type Answer = { status: number; data?: unknown }

export type RecordAbove = { read: () => Promise<Answer>; gone: Text }

export const codeTexts: Record<ErrorCode, string> = {
  required: 'error-field-required',
  tooLong: 'error-field-too-long',
  tooLarge: 'error-too-large',
  taken: 'error-taken',
  invalid: 'error-invalid',
  lastOrganizer: 'error-last-organizer',
  beforeFirstDay: 'error-last-day-before-first-day',
  firstDayInPast: 'error-first-day-in-past',
  ended: 'error-gathering-ended',
  cancelled: 'error-gathering-cancelled',
  notCancelled: 'error-gathering-not-cancelled',
  begun: 'error-gathering-begun',
  beforeArrival: 'response-error-departure-before-arrival',
  deadlinePassed: 'error-deadline-passed',
  deadlineInPast: 'error-deadline-in-past',
  comma: 'error-places-comma',
  duplicate: 'error-places-duplicate',
  tooMany: 'error-places-too-many',
  changed: 'error-changed',
  deleted: 'error-project-gone',
  inProject: 'error-gathering-in-project',
  takenOut: 'error-invitation-gone',
  noOpenGathering: 'error-no-open-gathering',
  locked: 'error-setting-locked',
  unconfirmed: 'settings-question-changed',
  timeRequired: 'error-time-incomplete',
  unknownTimeZone: 'error-time-zone-unknown',
  offsetMismatch: 'error-time-offset',
  notAfterStart: 'error-end-not-after-start',
}

export const noAnswer: Message = { id: 'error-unexpected' }

export const signedOut: Message = { id: 'error-signed-out' }

export const formTexts = { notAccepted: 'error-not-accepted-in-form' }

const identifier = /^[\w-]+$/

const retryable = new Set([noAnswer.id, 'error-failed'])

export function mayRetry({ id }: Message): boolean {
  return retryable.has(id)
}

export function messageOfRefusal({ field, code, conflict }: Refusal, texts: Texts = {}): Message {
  const known: Texts = codeTexts
  const text = texts[`${field}.${code}`] ?? texts[code] ?? known[code]
  if (text === undefined) return notAccepted(texts)
  return typeof text === 'string' && conflict ? { id: text, args: { conflict } } : messageFrom(text)
}

export function messageOfAnswer({ status, data }: Answer, texts: Texts = {}): Message {
  const [refusal] = status === 422 ? errorsIn(data) : []
  if (refusal) return messageOfRefusal(refusal, texts)
  if (status === 404) return messageFrom(texts.gone ?? 'error-gone')
  if (status === 401) return signedOut
  if (status === 403) return { id: 'error-wrong-address' }
  if (status === 500 && typeof data === 'string' && identifier.test(data)) return { id: 'error-failed', args: { id: data } }
  return status >= 500 ? noAnswer : notAccepted(texts)
}

export async function messageOfAnswerBelow(above: RecordAbove, answer: Answer, texts: Texts): Promise<Message> {
  const read = answer.status === 404 ? await orFallback(above.read, undefined) : undefined
  return messageOfAnswer(answer, read?.status === 404 ? { ...texts, gone: above.gone } : texts)
}

export function errorOfRefusal({ code, conflict }: Refusal): ErrorOption {
  return { type: 'server', message: code, types: conflict ? { conflict } : undefined }
}

export function messageOfError(field: string, error: FieldError | undefined, texts: Texts = {}): Message | undefined {
  if (error?.message === undefined) return undefined
  const conflict = error.types?.conflict
  return messageOfRefusal({ field, code: error.message, conflict: typeof conflict === 'string' ? conflict : null }, texts)
}

function notAccepted(texts: Texts): Message {
  return messageFrom(texts.notAccepted ?? 'error-not-accepted')
}

function messageFrom(text: Text): Message {
  return typeof text === 'string' ? { id: text } : text
}

function errorsIn(data: unknown): ServerFieldError[] {
  return typeof data === 'object' && data !== null && 'errors' in data && Array.isArray(data.errors) ? (data.errors as ServerFieldError[]) : []
}
