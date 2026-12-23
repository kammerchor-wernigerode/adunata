import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://adunata.kammerchor-wernigerode.de',
  build: { format: 'file' },
  trailingSlash: 'never',
})
