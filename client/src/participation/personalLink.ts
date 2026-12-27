export function authorization(secret: string): RequestInit {
  return { headers: { Authorization: `Bearer ${secret}` } }
}
