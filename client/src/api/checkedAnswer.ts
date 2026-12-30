import type { QueryFunction, QueryFunctionContext, skipToken } from '@tanstack/react-query'
import { unexpectedStatus, withoutAnswer } from './requestError'

type Answer = { status: number }
type Queried<TAnswer extends Answer> = { queryFn?: QueryFunction<TAnswer> | typeof skipToken }

const shownStatuses = new Set([200, 401, 404])

export function withCheckedAnswer<TAnswer extends Answer, TOptions extends Queried<TAnswer>>(options: TOptions & Queried<TAnswer>): TOptions {
  const { queryFn } = options
  if (typeof queryFn !== 'function') return options
  return { ...options, queryFn: async (context: QueryFunctionContext) => checked(await answerOf(() => queryFn(context))) }
}

async function answerOf<TAnswer>(ask: () => TAnswer | Promise<TAnswer>): Promise<TAnswer> {
  try {
    return await ask()
  } catch (cause) {
    throw withoutAnswer(cause)
  }
}

function checked<TAnswer extends Answer>(answer: TAnswer): TAnswer {
  if (!shownStatuses.has(answer.status)) throw unexpectedStatus(answer.status)
  return answer
}
