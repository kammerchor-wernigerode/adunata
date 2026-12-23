import { DOCS_REVISION } from 'astro:env/server'

const repository = 'kammerchor-wernigerode/adunata'

export const hasStableRelease = DOCS_REVISION !== 'main'

export function guidePage(guide: string) {
  return `https://github.com/${repository}/blob/${DOCS_REVISION}/docs/operating/${guide}.md`
}

export function guideText(guide: string) {
  return `https://raw.githubusercontent.com/${repository}/${DOCS_REVISION}/docs/operating/${guide}.md`
}
