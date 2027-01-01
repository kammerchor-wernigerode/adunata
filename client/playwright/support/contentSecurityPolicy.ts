export const nonceOfBuiltPage = 'ADUNATA_CSP_NONCE'

export const contentSecurityPolicy = (nonce: string) => `default-src 'self'; style-src 'self' 'nonce-${nonce}'; frame-ancestors 'none'`
