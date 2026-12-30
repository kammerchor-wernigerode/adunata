type Report = (refused: { write: boolean }) => void

const withoutBody = new Set([204, 205, 304])

let report: Report = () => {}

export function onSignedOutAnswer(listener: Report) {
  report = listener
}

export function reportSignedOut({ status }: Response, method = 'GET') {
  if (status === 401) report({ write: method !== 'GET' })
}

export function organizerRequest<Answer>(address: string, options?: RequestInit): Promise<Answer> {
  return answerTo<Answer>(address, options, jsonOf)
}

export function organizerTextRequest<Answer>(address: string, options?: RequestInit): Promise<Answer> {
  return answerTo<Answer>(address, options, textOrJsonOf)
}

async function answerTo<Answer>(address: string, options: RequestInit = {}, dataOf: (response: Response) => Promise<unknown>): Promise<Answer> {
  const { method = 'GET', signal } = options
  const response = await fetch(address, options)
  const isQuery = method === 'GET' && signal
  const isSignIn = method === 'POST' && address === '/api/sessions'
  if (!isQuery && !isSignIn) reportSignedOut(response, method)
  return { data: await dataOf(response), status: response.status, headers: response.headers } as Answer
}

async function jsonOf(response: Response): Promise<unknown> {
  if (withoutBody.has(response.status)) return {}
  const body = await response.text()
  return body ? JSON.parse(body) : {}
}

async function textOrJsonOf(response: Response): Promise<unknown> {
  const isJson = (response.headers.get('Content-Type') ?? '').toLowerCase().includes('json')
  return isJson || withoutBody.has(response.status) ? jsonOf(response) : response.text()
}
