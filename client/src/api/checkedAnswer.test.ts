import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { withCheckedAnswer } from './checkedAnswer'

const queryKey = ['/api/members']

function answersWith(answer: { status: number; data?: string }) {
  return withCheckedAnswer({ queryKey, retry: false, queryFn: async () => answer })
}

describe('answer of the API behind a query', () => {
  it.each([500, 403, 422])('fails the query with status %s and keeps the data that loaded before', async (status) => {
    const queryClient = new QueryClient()
    const loaded = { status: 200, data: 'members' }
    await queryClient.query(answersWith(loaded))
    await expect(queryClient.query(answersWith({ status }))).rejects.toThrow(`The API answered with status ${status}`)
    expect(queryClient.getQueryData(queryKey)).toBe(loaded)
  })

  it.each([200, 401, 404])('hands status %s to the page', async (status) => {
    await expect(new QueryClient().query(answersWith({ status }))).resolves.toEqual({ status })
  })
})
