import { HttpResponse } from 'msw'

const errorId = 'k3Jx9QmT2vLp7RaB'

export const failedText = `Adunata could not do this. If it happens again, tell the operator the error ${errorId}.`

export const notAcceptedInForm = 'Adunata did not accept this. Note your entries and reload the page, because it then loses them.'

export function refusal(field: string, code: string, conflict?: string) {
  return HttpResponse.json({ errors: [{ field, code, conflict }] }, { status: 422 })
}

export function withoutReason() {
  return HttpResponse.json({ errors: [] }, { status: 422 })
}

export function gone() {
  return new HttpResponse(null, { status: 404 })
}

export function failure() {
  return HttpResponse.json(errorId, { status: 500 })
}
