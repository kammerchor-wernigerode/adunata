import { readFile, writeFile } from 'node:fs/promises'
import sitemap from '@astrojs/sitemap'
import { defineConfig, envField, fontProviders } from 'astro/config'

const typeface = '@fontsource-variable/familjen-grotesk'
const notices = [
  { name: 'Familjen Grotesk', license: 'OFL-1.1', file: `node_modules/${typeface}/LICENSE` },
  { name: 'GitHub mark of Octicons 17.0.0', license: 'MIT', file: 'licenses/octicons.txt' },
]

async function noticeText({ name, license, file }) {
  const text = await readFile(new URL(file, import.meta.url), 'utf8')
  return `${name} (${license})\n\n${text.trim()}\n`
}

const shipLicenses = {
  name: 'ship-licenses',
  hooks: {
    'astro:build:done': async ({ dir }) => writeFile(new URL('licenses.txt', dir), (await Promise.all(notices.map(noticeText))).join('\n\n')),
  },
}

export default defineConfig({
  site: 'https://adunata.kammerchor-wernigerode.de',
  trailingSlash: 'never',
  build: { format: 'file' },
  markdown: { syntaxHighlight: false },
  security: {
    csp: {
      directives: ["default-src 'none'", "img-src 'self'", "connect-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'"],
    },
  },
  env: { schema: { DOCS_REVISION: envField.string({ context: 'server', access: 'public', default: 'main' }) } },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Familjen Grotesk',
      cssVariable: '--typeface',
      display: 'optional',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [{ src: [`${typeface}/files/familjen-grotesk-latin-wght-normal.woff2`], weight: '400 700', style: 'normal' }],
      },
    },
  ],
  image: { service: { entrypoint: 'astro/assets/services/sharp', config: { webp: { lossless: true } } } },
  integrations: [sitemap(), shipLicenses],
})
