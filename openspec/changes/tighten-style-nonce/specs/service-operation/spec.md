## MODIFIED Requirements

### Requirement: Content Security Policy
Every response of Adunata SHALL carry a `Content-Security-Policy` that admits scripts, styles, fonts and data only from Adunata and forbids framing by any site. The entry page, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, SHALL also admit style elements carrying a nonce, which SHALL be new for each response and SHALL come from the random generator of the operating system. The policy SHALL admit no other inline style. The entry page SHALL carry `Cache-Control: no-cache` when it answers with status 200. No response SHALL leave Adunata with a policy that a route set on its own. When the random generator fails, the entry page SHALL answer with status 500 and `Cache-Control: no-store`, and the process SHALL keep serving.

#### Scenario: API response
- **WHEN** a client requests `/api/catalogs/de`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Asset of the client
- **WHEN** a browser requests `/licenses.txt` or a script, style or font of the client
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Entry page
- **WHEN** a browser requests `/`, `/index.html` or a client route such as `/gatherings/42`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`
- **AND** `<nonce>` consists of 64 hexadecimal characters
- **AND** the HTML of the response carries the same `<nonce>` and no placeholder for it
- **AND** the policy contains neither `'unsafe-inline'` nor a hash
- **AND** the response carries `Cache-Control: no-cache`, so that no cache hands one nonce to several visitors

#### Scenario: Fresh nonce for each response
- **WHEN** a browser requests `/` twice
- **THEN** the two responses carry different nonces

#### Scenario: Route with a weaker policy of its own
- **WHEN** a route behind the layer for the security headers answers with `Content-Security-Policy: default-src *`
- **THEN** the response leaves with `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Route that writes a nonce into its own policy
- **WHEN** a route behind the layer for the security headers answers with `Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-abc'; frame-ancestors 'none'`
- **THEN** the response leaves with `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Random generator fails on the entry page
- **WHEN** the random generator of the operating system fails while Adunata serves the entry page
- **THEN** the response has status 500, an empty body, `Cache-Control: no-store` and `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`
- **AND** the server logs the error and the process keeps running, so the next request for `/` is answered with status 200 once the generator works again
