import { copyFile } from 'node:fs/promises'
import sitemap from '@astrojs/sitemap'
import { defineConfig, envField, fontProviders } from 'astro/config'

const typeface = '@fontsource-variable/familjen-grotesk'
const typefaceLicense = new URL(`node_modules/${typeface}/LICENSE`, import.meta.url)

const shipTypefaceLicense = {
  name: 'ship-typeface-license',
  hooks: {
    'astro:build:done': ({ dir }) => copyFile(typefaceLicense, new URL('_astro/fonts/familjen-grotesk-license.txt', dir)),
  },
}

export default defineConfig({
  site: 'https://adunata.kammerchor-wernigerode.de',
  trailingSlash: 'never',
  build: { format: 'file' },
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
  integrations: [sitemap(), shipTypefaceLicense],
})
