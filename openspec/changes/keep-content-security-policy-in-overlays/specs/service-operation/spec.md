## ADDED Requirements

### Requirement: Content Security Policy
Every response of Adunata SHALL carry a `Content-Security-Policy` that admits scripts, styles, fonts and data only from Adunata and forbids framing by any site. The entry page, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, SHALL also admit style elements carrying a nonce, which SHALL be new for each response and SHALL come from the random generator of the operating system. The policy SHALL admit no other inline style. The entry page SHALL carry `Cache-Control: no-cache`.

#### Scenario: API response
- **WHEN** a client requests `/api/catalogs/de`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Asset of the client
- **WHEN** a browser requests `/licenses.txt` or a script, style or font of the client
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Entry page
- **WHEN** a browser requests `/`, `/index.html` or a client route such as `/gatherings/42`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`
- **AND** the HTML of the response carries the same `<nonce>` and no placeholder for it
- **AND** the policy contains neither `'unsafe-inline'` nor a hash
- **AND** the response carries `Cache-Control: no-cache`, so that no cache hands one nonce to several visitors

#### Scenario: Fresh nonce for each response
- **WHEN** a browser requests `/` twice
- **THEN** the two responses carry different nonces
