# Tasks

## 1. Project of the site

- [x] 1.1 Create `site/` with `package.json` (`packageManager`, `engines`, scripts `dev`, `build`, `test`, `lint:licenses`), `pnpm-workspace.yaml` with the release age of seven days, `astro.config.mjs` with the public address as `site` and no `base`. Add `astro` and `@fontsource-variable/familjen-grotesk` and name their licenses in the commit. Verify that `pnpm install --frozen-lockfile` and `pnpm run build` succeed in `site/` with an empty page.
- [x] 1.2 Ignore `site/node_modules/`, `site/dist/` and `site/.astro/` in Git. Verify that `git status` shows none of them after a build.
- [x] 1.3 Let `client/scripts/check-licenses.mjs` take the file of exceptions as an optional third argument, add `site/license-exceptions.json` and the script `lint:licenses` of the site. Verify that `pnpm run lint:licenses` passes in `client/` and in `site/`, and that it fails in `site/` for a package with a license outside the list once its exception is removed.

## 2. Layout and second page

- [x] 2.1 Build the layout with document head, typeface, colour tokens for light and dark, the head of the page with wordmark, a link given as property, the two marks with their accessible names, and the foot with the links to the imprint and the privacy notice, in German "Impressum" and "Datenschutz", as the approved design draws it. Copy the license text of the typeface into the built site through a hook of the build. Verify that the built site holds the font file and its license text and that the layout holds no address of another host for a resource.
- [x] 2.2 Build `src/pages/selbst-betreiben.astro` with the accepted texts and the styles of the approved design. Verify with captures at 360, 390, 768, 1280 and 1440 px in light and dark that the built page matches the approved design, does not scroll sideways and has no violation of axe.

## 3. First page

- [x] 3.1 Cut the pictures of the application from the captures with the boxes of the approved design, one PNG per cut and colour scheme from captures at a scale of two, and add them to `src/assets/`. Verify that every picture shows invented names only and that the files are the twelve cuts in both schemes.
- [x] 3.2 Add the drawings as SVG files that the page inlines, hidden from assistive technology. Verify that the built page holds each drawing once and that none has an accessible name.
- [x] 3.3 Build `src/pages/index.astro` with the accepted texts, the alternative texts and the styles of the approved design. Each picture is a `picture` element with WebP from Astro's image service, a source for the dark scheme, and width and height. Verify with captures at 360, 390, 768, 1280 and 1440 px in light and dark that the built page matches the approved design, does not scroll sideways and has no violation of axe, and compare each picture with its PNG for blurred text.
- [x] 3.4 Verify in a browser that the links between the two pages work in both directions on the built site and that a page load makes requests to the host of the site only.

- [x] 3.5 Load the typeface through the fonts of Astro with preload, a fallback of the same metrics and `font-display: optional`. Verify with a delayed font file and delayed pictures at 390, 768 and 1280 px that the browser reports no layout shift.

## 4. Test of the built pages

- [x] 4.1 Add the test file under `site/tests/` for `node --test` as the design describes: both pages exist, German is the declared language, no resource comes from another host, the foot holds its two links, the license text of the typeface is present. Verify that `pnpm run test` passes after a build and that each assertion fails when its rule is broken, for example with a stylesheet from a CDN in the layout.

- [x] 4.2 Add the sitemap, `robots.txt`, `llms.txt`, `humans.txt`, the web app manifest with its icons and the metadata in the head, as the design describes. Extend the test: the sitemap and `llms.txt` hold every page, and every file that the head or the manifest names exists. Verify that each new assertion fails when its rule is broken.

## 5. CI, publication and updates

- [ ] 5.1 Add `site/` to the paths of the job `changes`, add its output `site` and the job `site`, and let `Verdict` read the result. Verify with `actionlint` or a dry read that the workflow is valid, and on the pull request that a change of only `site/` runs the job `site` and skips `build` and `e2e`.
- [ ] 5.2 Add `.github/workflows/site.yaml` with build, upload and deployment, every action pinned to a commit. Verify that a manual run on the branch builds and uploads the artifact, and that the deployment is limited to `main`.
- [x] 5.3 Add the site to `.github/dependabot.yml` and to the workflow `advisories`. Verify that `pnpm audit --audit-level high` passes in `site/` and that the workflow file is valid.
- [x] 5.4 Describe the job `site`, the new path of `changes` and the workflow `site` in `docs/maintenance/ci.md`, the packages of the site in `docs/maintenance/dependency-updates.md` and the settings for GitHub Pages in `docs/maintenance/repository-settings.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

- [ ] 5.5 Link the guides at the commit of the latest stable release. Verify that a build with `DOCS_REVISION` holds that commit in all four links, that the test fails for a link to `main`, and on GitHub that a release publishes the site again.

## 6. Rules and guide

- [x] 6.1 Add the row for `site/`, the sentence on the language of the site and the site in the rule for licenses to `AGENTS.md`. Add a section on running, building and testing the site to `CONTRIBUTING.md`. Verify that the commands of the section run as written and that `python3 dev/markdown_links.py` prints nothing.

## 7. Integration

- [x] 7.1 Run `factory/checks.sh` in the root of the checkout and the commands of the job `site` in `site/`. Verify that all pass, including `editorconfig` and `comments` over the files of the site.
- [x] 7.2 Run `openspec validate add-product-site --strict` and verify that it passes.

## Workflow follow-up

- Before the merge, a maintainer turns on GitHub Pages with the source GitHub Actions, limits the environment `github-pages` to `main`, enters the custom domain and then adds the DNS record.
- After the merge, a maintainer turns on enforced HTTPS.
- The association adds the subdomain to its imprint and a section on the site and GitHub Pages to its privacy notice.
- Archive the change after the pull request is merged.
