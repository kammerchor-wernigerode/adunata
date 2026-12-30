type Report = (refused: { write: boolean }) => void

const withoutBody = new Set([204, 205, 304])
const textFile = /^text\/(calendar|csv|plain)\b/i

let report: Report = () => {}

export function onSignedOutAnswer(listener: Report) {
  report = listener
}

export function reportSignedOut({ status }: Response, method = 'GET') {
  if (status === 401) report({ write: method !== 'GET' })
}

export async function organizerRequest<Answer>(address: string, options: RequestInit = {}): Promise<Answer> {
  const { method = 'GET', signal } = options
  const response = await fetch(address, options)
  const isQuery = method === 'GET' && signal
  const isSignIn = method === 'POST' && address === '/api/sessions'
  if (!isQuery && !isSignIn) reportSignedOut(response, method)
  return { data: await dataOf(response), status: response.status, headers: response.headers } as Answer
}

async function dataOf(response: Response): Promise<unknown> {
  if (withoutBody.has(response.status)) return {}
  const body = await response.text()
  if (response.ok && textFile.test(response.headers.get('Content-Type') ?? '')) return body
  return body ? JSON.parse(body) : {}
}
