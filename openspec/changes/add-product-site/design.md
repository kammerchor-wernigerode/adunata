# Design

## Context

See `proposal.md` for the motivation. Both pages exist as approved designs outside the repository: static HTML with inline styles, drawings as inline SVG and pictures of the application cut from full captures by CSS. The first page comes from a template and two Python scripts. The second page is one file. The texts are accepted and the designs passed checks for sideways scroll and axe at 390 px and 1280 px in light and dark mode.

The repository builds server and client through the flake. The job `changes` of `.github/workflows/ci.yaml` decides from the changed paths whether the long jobs run, and the ruleset of `main` requires only the check `Verdict`. The check `editorconfig` of the flake reads every tracked file, and `dev/comments.py` reads every `.mjs` and `.ts` file, but no `.astro` file.

The owner decided three things before this design. The site is an Astro project. Its build runs apart from Nix so that it is not coupled to the client. Both pages get a foot with links to the imprint and the privacy notice of the association's website.

## Goals / Non-Goals

**Goals:**

- The built pages look like the approved designs at every width and in both colour schemes.
- A change to the site needs no knowledge of server, client or Nix.
- A broken site cannot reach `main`.
- A change on `main` is published without a step by a person.

**Non-Goals:**

- No script in the repository that takes the pictures of the application. The pictures come in as files. They go stale when the interface changes, and a later change may bring the script.
- No pages of the site's own for imprint and privacy notice.
- No analytics, no search, no second language.
- No check of the site inside the flake and none in `factory/checks.sh`.

## Decisions

### An Astro project of its own in `site/`

`site/` holds `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `astro.config.mjs`, `src/` and `public/`. It shares no package, no lock file and no configuration with `client/`. `pnpm-workspace.yaml` sets the same release age of seven days as the client. `package.json` pins pnpm with `packageManager` and Node with `engines`, and CI reads both from there.

Alternatives: Plain static files need no dependency, but the two pages would repeat head, colours and foot. The Jekyll build that GitHub Pages runs itself needs no workflow, but it reads only the root or `/docs` of a branch, so the source would live on a branch that the checks of `main` do not see.

### One layout, three pages, no script in the browser

`src/layouts/` holds one layout with the document head, the typeface, the colour tokens, the head of the page and the foot. `src/pages/index.astro` and `src/pages/selbst-betreiben.astro` hold the content and the styles that only that page uses. `src/pages/404.astro` is the page that GitHub Pages shows for an unknown address. Its drawing shares the rules for lines with those of the first page in `src/styles/drawing.css`. The link in the head differs per page, so the layout takes it as a property. The drawings of the first page become SVG files that the page inlines. The styles come from the approved designs unchanged, apart from what the shared layout needs and the names of classes and variables, which are English as all code. Astro ships no JavaScript for these pages, and the configuration adds none.

The built pages differ from the approved designs in three places. Pictures cut for the phone stay at 390 px, because they looked too large and soft between 430 and 767 px. Below 352 px the marks move closer together and long words break at a syllable, so the pages also work at 320 px. Text at twice its size wraps the head instead of squeezing the wordmark.

`astro.config.mjs` sets `site` to the public address and no `base`. The settings of the repository hold the host name, because GitHub ignores a file `CNAME` when a workflow publishes the site.

### Files for search engines, agents and browsers

`@astrojs/sitemap` writes the sitemap from the pages. The build also writes `llms.txt`, because its links follow the release. The other files are static files in `public/`.

|File|Format|
|-|-|
|`robots.txt`|RFC 9309, with the line `Sitemap` of sitemaps.org|
|`llms.txt`|llmstxt.org|
|`humans.txt`|humanstxt.org|
|`site.webmanifest`|Web Application Manifest of the W3C|

`llms.txt` stands in for an `agents.txt`. Two unrelated Internet-Drafts use that name, both have expired and neither is a standard. `llms.txt` is German like the pages and takes its sentences from them. `humans.txt` names the association and no person. The manifest sets `display` to `browser`, because the site is no application to install. Its icons are the icon of Adunata.

The layout writes the canonical address, the Open Graph properties and the keywords. The preview picture is the overview of the first page. The first page also names the site and its publisher as structured data of schema.org, because Google takes the name of a site from there. The block is data and runs nothing. Google ignores keywords, other search engines may read them.

### Links to the guides follow the latest release

The guides on `main` may describe settings that no release has yet. The links therefore name the commit of the latest stable release. The build takes it from the variable `DOCS_REVISION` and falls back to `main`, so a local build needs no network. The workflow `site` asks GitHub for the release and runs again after each run of the workflow `release`. The job `site` of `CI` sets the variable to its own commit, so a link that names `main` by hand fails the test of a pull request. It then builds and tests with `main` too, because that variant is online until the first stable release. `llms.txt` links the same guides as raw text, so the build writes it.

Alternative: A commit written into the pages by hand needs a pull request after every release, and nothing fails when someone forgets it.

### A notice until the first stable release

Both pages say that Adunata is still in development. The build shows the notice while `DOCS_REVISION` is `main`, which means that no stable release exists. So the run of the workflow `site` after the first stable release removes it. A hatched bar marks the notice, because hatching already stands for a tentative answer in the drawings and pictures. `llms.txt` carries the notice of the second page. The test expects the notice for `main` and its absence for a commit.

Alternative: Publishing the site only with the first stable release needs no notice, but nobody could judge Adunata until then.

### Each page carries a Content Security Policy

GitHub Pages sends no headers of our choice, so the policy stands in a `meta` element. Astro writes it during the build with the hash of each style it puts into a page. The policy starts from `default-src 'none'` and admits pictures, typeface, styles and manifest of the site itself. It also admits requests to the site itself, because Lighthouse otherwise cannot read `robots.txt` and `llms.txt` and calls them invalid. A policy in a `meta` element cannot forbid other sites to frame a page. That does no harm, because the pages take no input.

The policy blocks `style` attributes, so the drawings and pictures have none. The stylesheet counts the figures of the choir for their delay, and the browser takes the height of a picture from its `width` and `height`. The dev server of Astro sends no policy, so the test looks for the policy, the hashes and `style` attributes in the built pages.

Alternative: `'unsafe-inline'` for styles keeps the attributes, but the policy then admits every style that gets into a page.

### Pictures come in cut, Astro makes the formats

The designs cut each picture out of a full capture with CSS, which ships about five megabytes for twelve cuts. The cuts are made once, outside the repository, with the boxes the design uses. `src/assets/` gets one PNG per cut and colour scheme from captures at a scale of two. The page asks Astro's image service for lossless WebP in the size of the PNG and writes a `picture` element whose source for the dark scheme carries the media query. Width and height stand in the markup, so the page does not jump while it loads.

The pictures hold flat colours and text, so lossless WebP is smaller than lossy WebP at quality 80, about 540 against 800 kilobytes for all 24 files. Text stays as sharp as in the PNG. A second file in half the width is no smaller, so each picture has one width.

Alternative: Keeping the CSS cut keeps the designs' markup, but every reader loads full captures to see a part of each.

### The typeface is a package, licenses ship in one file

`@fontsource-variable/familjen-grotesk` supplies the font file. The fonts of Astro read the Latin file from the package, preload it and derive a fallback from Arial with the same metrics. `font-display: optional` keeps the browser from changing the typeface after it has shown the text, because even with equal metrics a line may break at another word and move everything below it. The cost is that the first page of a visit over a slow connection may stay in the fallback.

A hook of the build in `astro.config.mjs` writes `licenses.txt` with the license of the typeface from its package and the license of Octicons from `site/licenses/`, because the mark of GitHub in the head comes from there. Adunata serves its third-party notices under the same name. No `rel="license"` points to the file, because that relation names the license of the page itself.

### A test reads the built pages

`site/tests/` holds one test file for `node --test` that reads the built HTML and CSS. It fails when a page is missing, when a page asks another host for a style, a font, a picture or a script, when the foot lacks one of its two links, when a page lacks German as its language and when the license text of the typeface is missing. It also fails when a page is missing in the sitemap or in `llms.txt` and when a file that the head or the manifest names does not exist. The same holds for a guide that the release behind the links lacks, and the test asks Git for it. `astro check` finds what the build lets pass, such as a capture of the application without an alternative text. These are rules that a later change breaks without anyone seeing it, for example by adding a font from a CDN. The test needs no package. `pnpm run test` builds nothing, so CI runs it after `pnpm run build`.

Sideways scroll, axe and the look are checked once when this change is applied, with the captures of the approved designs as the measure. A permanent browser test would bring Playwright and its browsers into the site for two pages that rarely change.

### CI builds the site in a job of `CI`, a second workflow publishes it

The job `changes` adds `site/` to the paths that no build of server or client reads and gains an output `site`. It is `true` when a file under `site/`, one of the two workflow files, `docs/operating/`, `client/scripts/check-licenses.mjs` or `server/deny.toml` changed and in every case where `code` is `true` because the range is unknown. A new job `site` runs when that output is `true`: checkout, `pnpm/action-setup`, `actions/setup-node` with the version from `site/package.json`, then `pnpm install --frozen-lockfile`, `pnpm run lint:licenses`, `pnpm run check`, `pnpm run build` and `pnpm run test` in `site/`. `Verdict` needs the job and fails unless it succeeded or was skipped with `site` being `false`.

`.github/workflows/site.yaml` runs on a push to `main` that changes `site/` or the workflow itself, after each run of the workflow `release` and on a manual start. It builds with the same commands, uploads the result with `actions/upload-pages-artifact` and publishes it with `actions/deploy-pages` in the environment `github-pages`. One run at a time may publish. A published change is public at once under the domain of the association, so `human_paths` in `factory/config.json` names `site/*` and the software factory waits for a person. Every action is pinned to a commit, as in the other workflows.

The commands live in `site/package.json`, so both workflows repeat only the four steps of the setup. A reusable workflow for four steps would add a file and an indirection.

Alternatives: A build only in `site.yaml` cannot be part of the required check, because a workflow with a path filter does not report on every pull request. Publishing from `ci.yaml` would make the verification workflow a delivery pipeline. The official action of Astro builds and uploads in one step, but then the build of a pull request and the published build would run different steps.

### Licenses and advisories of the packages of the site

`client/scripts/check-licenses.mjs` takes the path of the file of exceptions as an optional third argument and keeps the client's file as its default. The name in an exception may hold a `*`, because sharp brings its library in one package per platform and an exception that matches no package fails the check. `site/package.json` gets a script `lint:licenses` that calls it with `site/license-exceptions.json`. The list of approved licenses stays in `server/deny.toml`, its one home. This is the only place where the site reads a file of the client. The check needs Linux or macOS, because the packages of sharp for Windows have other names.

The workflow `advisories` gains a step that runs `pnpm audit --audit-level high` in `site/` and the lock file of the site in its paths. The site gets no file of exceptions for advisories until one is needed. `overrides` in `site/pnpm-workspace.yaml` lifts `css-what` and `domutils`, which come in through Astro, to the versions that fix their advisories. `.github/dependabot.yml` gains an entry for npm in `/site` with the same schedule, cooldown and groups as the client.

Alternative: No automatic license check for the site would remove the coupling, but the rule for licenses would then hold for the site only as long as someone reads every new transitive package.

### Rules and documentation

`AGENTS.md` gains a row for `site/`, a sentence in Language that the pages of the site are German and use the words of the people they address, and the site in the rule for licenses with its own file of exceptions. `CONTRIBUTING.md` gains a section on running, building and testing the site. `docs/maintenance/ci.md` describes the job `site`, the new path of `changes` and the workflow `site`. `docs/maintenance/dependency-updates.md` names the packages of the site. `docs/maintenance/repository-settings.md` gains the settings for GitHub Pages: the source GitHub Actions, the custom domain, enforced HTTPS and the rule that only `main` deploys to the environment `github-pages`.

### Architecture documentation and decision records

The site adds nothing to `docs/arc42/`. Only the risk about advisories in section 11 now says that it speaks of what Adunata ships, because the lock file of the site is scanned too. The site is no building block of Adunata, runs on no instance and takes part in no runtime scenario. It is a publication about the product, so neither the context view nor the deployment view of the system gains an element.

|Decision|Record|Reason|
|-|-|-|
|Astro for the site|None|The generator of a site outside the system is tooling and no architecture of Adunata. `CONTRIBUTING.md` documents it.|
|Build apart from Nix, job in `CI`, workflow `site`|None|How CI splits its jobs is no architecture. `docs/maintenance/ci.md` documents it.|
|Publication on GitHub Pages under the association's domain|None|Where a publication about the product is hosted changes no part of the system. `docs/maintenance/repository-settings.md` documents it.|
|Links to imprint and privacy notice of the association|None|A legal duty of the publisher and a requirement of the capability `product-site`.|

## Risks / Trade-offs

- [The pictures show the interface of the day they were taken, and a redesign of the application is under way] → The pictures are files that a later change replaces. This change names the missing script as a non-goal.
- [`dev/comments.py` and the check `editorconfig` read the files of the site] → `dev/comments.py` learns to read Astro files. The site holds no comments and follows `.editorconfig`. Long lines of SVG paths break no rule of it.
- [The site and the client pin pnpm separately, and only the client's pin is compared with the flake] → The site pins 12.29.0, because `pnpm audit` also checks the pinned pnpm and versions before 12.10.0 have a critical advisory. `docs/maintenance/dependency-updates.md` says that a maintainer updates the pin of the site by hand.
- [The first run of `site` fails while GitHub Pages is off] → The migration plan turns it on before the merge.
- [The two links meet the legal duty only when the association's imprint covers the subdomain and its privacy notice names the site and GitHub Pages] → The migration plan lists both additions. They happen outside the repository.
- [A guide that gets a new name is missing in the latest release until the next one] → The publication stops before the upload. `docs/maintenance/ci.md` says to leave a file under the old name until a stable release holds the new one.
- [A failure of the job `site` on `main` holds back the image of that commit, because `publish` needs a successful run of `CI`] → `docs/maintenance/ci.md` names the remedy.
- [A change of `client/scripts/check-licenses.mjs` can break the check of the site] → The job `site` runs when that script changes.

## Migration Plan

1. A maintainer sets the source of GitHub Pages to GitHub Actions and restricts the environment `github-pages` to `main`.
2. A maintainer enters the custom domain in the settings and adds the DNS record afterwards. In the other order, someone else could claim the subdomain on GitHub Pages. The domain has to work before the first publication, because the pages hold addresses from the root of the host and find neither styles nor pictures below the path that GitHub assigns.
3. The pull request is merged, and the workflow `site` publishes the site. A maintainer turns on enforced HTTPS once the certificate exists.
4. The association adds to its imprint that it covers the subdomain and to its privacy notice a section on the site and GitHub Pages.
5. Rollback: revert the pull request. The last published state stays online until a maintainer removes the DNS record and then the site in the settings. In the other order, someone else could claim the subdomain.

## Open Questions

- Whether `README.md` and the description of the repository link to the site once it is online.
