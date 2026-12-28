import { describe, expect, it } from 'vitest'
import { messageOfAnswer, messageOfRefusal } from './refusal'

const texts = { gone: 'error-member-gone', notAccepted: 'error-not-accepted-in-form', 'mail.taken': 'error-mail-taken' }
const refused = (code: string) => ({ status: 422, data: { errors: [{ field: 'gathering', code }, { field: 'title', code: 'required' }] } })

describe('message of an answer', () => {
  it.each([
    ['the first of several reasons', refused('ended'), {}, { id: 'error-gathering-ended' }],
    ['something deleted', { status: 404, data: {} }, {}, { id: 'error-gone' }],
    ['something deleted that the caller names', { status: 404 }, texts, { id: 'error-member-gone' }],
    ['an ended session', { status: 401 }, texts, { id: 'error-signed-out' }],
    ['a wrong address of the instance', { status: 403 }, texts, { id: 'error-wrong-address' }],
    ['an error with its identifier', { status: 500, data: 'k3Jx9QmT2vLp7RaB' }, texts, { id: 'error-failed', args: { id: 'k3Jx9QmT2vLp7RaB' } }],
    ['an error without an identifier', { status: 500, data: {} }, texts, { id: 'error-unexpected' }],
    ['a page of a proxy with status 500', { status: 500, data: '<h1>Down</h1>' }, texts, { id: 'error-unexpected' }],
    ['an answer of a proxy', { status: 502, data: 'Bad gateway' }, texts, { id: 'error-unexpected' }],
    ['an empty list of errors', { status: 422, data: { errors: [] } }, {}, { id: 'error-not-accepted' }],
    ['an empty list of errors in a form', { status: 422, data: { errors: [] } }, texts, { id: 'error-not-accepted-in-form' }],
    ['a reason that the client does not know', refused('eclipsed'), {}, { id: 'error-not-accepted' }],
    ['a request without the expected form', { status: 400, data: { errors: [] } }, {}, { id: 'error-not-accepted' }],
  ])('names %s', (_, answer, given, message) => {
    expect(messageOfAnswer(answer, given)).toEqual(message)
  })
})

describe('message of a refusal', () => {
  it('prefers the text of the caller for a field and names the conflict', () => {
    const refusal = { field: 'mail', code: 'taken', conflict: 'sophie@example.org' }
    expect(messageOfRefusal(refusal, texts)).toEqual({ id: 'error-mail-taken', args: { conflict: 'sophie@example.org' } })
    expect(messageOfRefusal({ ...refusal, field: 'name' }, texts).id).toBe('error-taken')
  })
})
