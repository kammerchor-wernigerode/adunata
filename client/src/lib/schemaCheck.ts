import { zodResolver } from '@hookform/resolvers/zod'
import type { FieldError, FieldErrors, FieldValues, Resolver } from 'react-hook-form'
import { z } from 'zod'
import type { ErrorCode, FieldError as ServerFieldError } from '@/api/generated/model'
import { trimmed } from './invisibleCharacter'

type CodesOutOfRange = Partial<Record<string, ErrorCode>>
type RawIssue = Parameters<z.core.$ZodErrorMap>[0]

function withoutOuterSpace(value: unknown): unknown {
  if (typeof value === 'string') return trimmed(value)
  if (Array.isArray(value)) return value.map(withoutOuterSpace)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, withoutOuterSpace(inner)]))
}

function firstRefusalOfEntries(errors: (FieldError | undefined)[]): FieldError | undefined {
  const codes: ErrorCode[] = ['required', 'tooLong']
  return codes.map((code) => errors.find((error) => error?.message === code)).find(Boolean) ?? errors.find(Boolean)
}

function codeOf(issue: RawIssue, outOfRange: CodesOutOfRange): ErrorCode {
  if (issue.input === '' || issue.input === null || issue.input === undefined) return 'required'
  if (issue.code !== 'too_big' && issue.code !== 'too_small') return 'invalid'
  if (issue.origin === 'array') return issue.code === 'too_big' ? 'tooMany' : 'required'
  if (issue.origin === 'string') return 'tooLong'
  return outOfRange[String(issue.path?.[0])] ?? 'invalid'
}

export function refusalsOf(schema: z.ZodType, values: unknown, outOfRange: CodesOutOfRange = {}): ServerFieldError[] {
  const { error } = schema.safeParse(withoutOuterSpace(values), { error: (issue) => codeOf(issue, outOfRange) })
  const refusals = new Map<string, ServerFieldError>()
  for (const { path, message } of error?.issues ?? []) {
    const field = String(path[0])
    if (!refusals.has(field)) refusals.set(field, { field, code: message as ErrorCode })
  }
  return [...refusals.values()]
}

export function schemaResolver<Values extends FieldValues>(
  schema: z.ZodType,
  describe: (refusal: ServerFieldError, values: Values) => string,
): Resolver<Values> {
  const trimming = z.preprocess(withoutOuterSpace, schema) as unknown as z.ZodType<Values, Values>
  const check = zodResolver(trimming, { error: (issue) => codeOf(issue, {}) })
  return async (values, context, options) => {
    const result = await check(values, context, options)
    const errors = Object.entries(result.errors).map(([field, error]) => {
      const { type, message } = (Array.isArray(error) ? firstRefusalOfEntries(error) : error) as FieldError
      return [field, { type, message: describe({ field, code: message as ErrorCode }, values) }]
    })
    return errors.length > 0 ? { values: {}, errors: Object.fromEntries(errors) as FieldErrors<Values> } : result
  }
}
