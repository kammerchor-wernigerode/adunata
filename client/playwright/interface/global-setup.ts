import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { preview, type Plugin } from 'vite'
import { contentSecurityPolicy, nonceOfBuiltPage } from '../support/contentSecurityPolicy.ts'

const client = path.resolve(import.meta.dirname, '../..')

const withoutApi: Plugin = {
  name: 'without-api',
  configurePreviewServer(server) {
    server.middlewares.use('/api', (_request, response) => {
      response.statusCode = 501
      response.end()
    })
  },
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const outDir = mkdtempSync(path.join(tmpdir(), 'adunata-interface-'))
  process.once('exit', () => rmSync(outDir, { recursive: true, force: true }))
  execFileSync('pnpm', ['exec', 'vite', 'build', '--outDir', outDir, '--emptyOutDir'], { cwd: client, stdio: 'inherit' })
  const server = await preview({
    configFile: false,
    root: client,
    logLevel: 'warn',
    plugins: [withoutApi],
    build: { outDir },
    preview: { port: 0, headers: { 'Content-Security-Policy': contentSecurityPolicy(nonceOfBuiltPage) } },
  })
  process.env.ADUNATA_INTERFACE_URL = server.resolvedUrls!.local[0]
  return () => server.close()
}
