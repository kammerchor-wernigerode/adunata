# Proposal

## Why

Issue #511 describes two problems. A person who plans rehearsal weekends cannot judge Adunata from a repository. A technical person has to click through a file tree to find the guides. Two designed pages with accepted texts exist outside the repository. They need a home in the repository, a build and a public address before the first stable release.

## What Changes

- A product site with two German pages is added under `site/` as an Astro project of its own. The first page tells a planner what Adunata does. The second page tells a technical person what running it needs.
- Both pages end with a foot that links to the imprint and the privacy notice of the association's website. An assessment found that a public site of a registered association needs both under § 18 MStV and Art. 13 GDPR.
- Both pages say that Adunata is still in development until the first stable release exists.
- An unknown address leads to an error page with links to both pages.
- The site ships its typeface and its pictures itself and loads nothing from another host. It serves the license texts of third-party parts in `/licenses.txt`.
- Search engines, agents and browsers find a sitemap, `robots.txt`, `llms.txt`, `humans.txt`, a web app manifest and metadata on each page.
- A new workflow publishes the site to GitHub Pages at `adunata.kammerchor-wernigerode.de` on each push to `main` that changes it and after each release.
- CI builds and tests the site on pull requests that change it, without Nix and apart from the client. The job `Verdict` covers that result.
- Dependabot and the workflow `advisories` cover the packages of the site.
- `AGENTS.md` names the site, lets it be German and extends the rule for licenses to its packages.
- The software factory waits for a person before it merges a change to the site.

## Capabilities

### New Capabilities

- `product-site`: The public pages that present Adunata to people outside the project, what they hold, how they behave for a reader and where they are published.

### Modified Capabilities

None.

## Impact

- New folder `site/` with a Node project of its own: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, pages, pictures, drawings, license texts and a test of the built pages.
- New dependencies, all for build and test except the typeface: `astro` (MIT), `@astrojs/sitemap` (MIT), `@astrojs/check` (MIT), `typescript` (Apache-2.0) and `@fontsource-variable/familjen-grotesk` (OFL-1.1). The mark of GitHub comes from Octicons (MIT).
- `.github/workflows/ci.yaml`: the job `changes` lists `site/` and reports whether it changed, a new job `site` builds and tests it, and `Verdict` reads its result.
- New `.github/workflows/site.yaml` for the publication.
- `.github/workflows/advisories.yaml` and `.github/dependabot.yml` gain the site.
- `client/scripts/check-licenses.mjs` accepts the file of exceptions as an argument, so that the site can use the same list of approved licenses.
- `dev/comments.py` reads Astro files, `factory/config.json` names `site/*` in `human_paths` and the module of the IDE excludes the built site.
- The installation guide says what a change of the database schema before the first stable release means for an update, as the notice on the second page does.
- `AGENTS.md`, `CONTRIBUTING.md` and `docs/maintenance/` describe the site, its checks and the settings of the repository for GitHub Pages. A sentence about advisories in section 11 of `docs/arc42/` becomes more precise.
- Outside the repository: a DNS record for the subdomain, the settings for GitHub Pages and two additions to the imprint and the privacy notice of the association's website. A maintainer does these by hand.
- No change to server, client, database or any existing capability.
