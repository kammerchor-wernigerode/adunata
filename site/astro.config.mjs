import { copyFile } from 'node:fs/promises'
import { defineConfig } from 'astro/config'

const typefaceLicense = new URL('node_modules/@fontsource-variable/familjen-grotesk/LICENSE', import.meta.url)

const shipTypefaceLicense = {
  name: 'ship-typeface-license',
  hooks: {
    'astro:build:done': ({ dir }) => copyFile(typefaceLicense, new URL('_astro/familjen-grotesk-license.txt', dir)),
  },
}

export default defineConfig({
  site: 'https://adunata.kammerchor-wernigerode.de',
  trailingSlash: 'never',
  build: { format: 'file' },
  image: { service: { entrypoint: 'astro/assets/services/sharp', config: { webp: { lossless: true } } } },
  integrations: [shipTypefaceLicense],
})
