function mailpit(): string {
  const url = process.env.ADUNATA_E2E_MAILPIT_URL
  if (!url) throw new Error('ADUNATA_E2E_MAILPIT_URL is missing, run the tests with pnpm run e2e')
  return url
}

/** The IDs of the mails to an address that Mailpit holds. Tests that run at the same time send mail too, so a test reads only mail to an address it owns. */
export async function mailsTo(address: string): Promise<Set<string>> {
  const query = encodeURIComponent(`to:"${address}"`)
  const list = (await (await fetch(`${mailpit()}/api/v1/search?query=${query}&limit=100`)).json()) as { messages: { ID: string }[] }
  return new Set(list.messages.map((message) => message.ID))
}

/** The path of a link of a kind, such as /invitation#3f9a…, in a mail to an address that is not among the mails `before`, waiting until it arrives. */
export async function linkInNewMail(kind: string, address: string, before: Set<string>): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt++) {
    for (const id of await mailsTo(address)) {
      if (before.has(id)) continue
      const message = (await (await fetch(`${mailpit()}/api/v1/message/${id}`)).json()) as { Text: string }
      const found = message.Text.match(new RegExp(`/${kind}#[0-9a-f]{64}`))
      if (found) return found[0]
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`no ${kind} link to ${address} arrived`)
}
