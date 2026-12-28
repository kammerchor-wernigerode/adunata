# Repository settings

The repository expects these settings, which no file holds:

|Setting|Where|
|-|-|
|Dependabot alerts and security updates|Settings, Advanced Security|
|Secret Protection with push protection|Settings, Advanced Security|
|Private vulnerability reporting, which the form in the [security policy](../../SECURITY.md) needs|Settings, Advanced Security|
|Ruleset for `main` that requires the check `Verdict`, with a bypass for admins|Settings, Rules|
|Ruleset for tags `v*` that restricts creation, update and deletion, with a bypass for admins|Settings, Rules|
|Immutable releases, which lock [a published release](releases.md#correct-a-mistake)|Settings, General, Releases|
|GitHub App `adunata-client-dependencies` with the repository permission Contents read and write, installed on this repository only|Settings of the organization, Developer settings, GitHub Apps|
|Secrets `CLIENT_DEPENDENCIES_APP_CLIENT_ID` and `CLIENT_DEPENDENCIES_APP_PRIVATE_KEY` with the client ID and a private key of that App, stored twice, as Dependabot secrets for runs that Dependabot starts and as Actions secrets for runs that a person starts by pushing to its branch|Settings, Secrets and variables, Dependabot and Actions|
|GitHub App [Claude](https://github.com/apps/claude) installed on this repository|Settings of the organization, GitHub Apps|
|Actions secret `CLAUDE_CODE_OAUTH_TOKEN` with a token from `claude setup-token`. The reviews of [`review`](../../.github/workflows/review.yaml) count against the Claude subscription of the maintainer who created the token.|Settings, Secrets and variables, Actions|
|Source of GitHub Pages set to GitHub Actions, before the first run of [`site`](../../.github/workflows/site.yaml)|Settings, Pages|
|Custom domain `adunata.kammerchor-wernigerode.de` for GitHub Pages with enforced HTTPS. Enter it before the DNS zone gets a `CNAME` record for the subdomain that points to `kammerchor-wernigerode.github.io`. A record without the setting lets someone else claim the subdomain. GitHub offers HTTPS once it has issued the certificate.|Settings, Pages|
|Environment `github-pages` that only the branch `main` may deploy to|Settings, Environments|
|Package `adunata` public, once after the first run of [`publish`](../../.github/workflows/publish.yaml) created it. This cannot be undone.|Packages of the organization, `adunata`, Package settings|
