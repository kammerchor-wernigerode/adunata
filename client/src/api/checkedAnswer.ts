import type { QueryFunction, QueryFunctionContext, skipToken } from '@tanstack/react-query'

type Answer = { status: number }
type Queried<TAnswer extends Answer> = { queryFn?: QueryFunction<TAnswer> | typeof skipToken }

const shownStatuses = new Set([200, 401, 404])

export function withCheckedAnswer<TAnswer extends Answer, TOptions extends Queried<TAnswer>>(options: TOptions & Queried<TAnswer>): TOptions {
  const { queryFn } = options
  if (typeof queryFn !== 'function') return options
  return { ...options, queryFn: async (context: QueryFunctionContext) => checked(await queryFn(context)) }
}

function checked<TAnswer extends Answer>(answer: TAnswer): TAnswer {
  if (!shownStatuses.has(answer.status)) throw new Error(`The API answered with status ${answer.status}`)
  return answer
}
