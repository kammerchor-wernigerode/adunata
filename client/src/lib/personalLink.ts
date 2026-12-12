/** The options of a request that carries the secret of a personal link. The secret leaves the client only in the `Authorization` header. */
export function authorization(secret: string): RequestInit {
  return { headers: { Authorization: `Bearer ${secret}` } }
}
