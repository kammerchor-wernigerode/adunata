type Report = (refused: { write: boolean }) => void

const withoutBody = new Set([204, 205, 304])

let report: Report = () => {}
let session = 0

export function onSignedOutAnswer(listener: Report) {
  report = listener
}

export function startNewSession() {
  session += 1
}

export function signedOutReport(method = 'GET') {
  const sentIn = session
  return ({ status }: Response) => {
    if (status === 401 && sentIn === session) report({ write: method !== 'GET' })
  }
}

export function organizerRequest<Answer>(address: string, options?: RequestInit): Promise<Answer> {
  return answerTo<Answer>(address, options, jsonOf)
}

export function organizerTextRequest<Answer>(address: string, options?: RequestInit): Promise<Answer> {
  return answerTo<Answer>(address, options, textOrJsonOf)
}

async function answerTo<Answer>(address: string, options: RequestInit = {}, dataOf: (response: Response) => Promise<unknown>): Promise<Answer> {
  const { method = 'GET', signal } = options
  const reportSignedOut = signedOutReport(method)
  const response = await fetch(address, options)
  const isQuery = method === 'GET' && signal
  const isSignIn = method === 'POST' && address === '/api/sessions'
  if (!isQuery && !isSignIn) reportSignedOut(response)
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
