export class RequestError extends Error {}

export function unexpectedStatus(status: number): RequestError {
  return new RequestError(`The API answered with status ${status}`)
}

export function withoutAnswer(cause: unknown): RequestError {
  return new RequestError(cause instanceof Error ? cause.message : String(cause), { cause })
}
