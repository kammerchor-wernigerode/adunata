/// <reference types="vitest/config" />
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { inspect, stripVTControlCharacters } from 'node:util'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Logger, type Plugin } from 'vite'
import notices from './notices.json' with { type: 'json' }

const fonts = ['literata', 'source-sans-3']
const bundledLicensesFile = '.vite/licenses.json'
const noticesFile = 'licenses.txt'
const bundledPackagesFile = 'node_modules/.bundled-packages.json'

type Notice = {
  name: string
  version: string
  identifier?: string
  text?: string
}

function fromClient(file: string): string {
  return path.resolve(import.meta.dirname, file)
}

function readOrFail(file: string, reason: string): string {
  if (!existsSync(fromClient(file))) {
    throw new Error(`${file} does not exist, but ${reason}`)
  }
  return readFileSync(fromClient(file), 'utf-8').trim()
}

function installedPackage(name: string, directory: string): Notice {
  const manifest = JSON.parse(readOrFail(`${directory}/package.json`, `client/notices.json names ${name}`)) as { version: string; license?: string }
  const licenseFile = ['LICENSE', 'LICENSE.md'].map((file) => `${directory}/${file}`).find((file) => existsSync(fromClient(file)))
  const thirdPartyFile = `${directory}/THIRD-PARTY-LICENSE`
  const texts = [readOrFail(licenseFile ?? `${directory}/LICENSE`, `${name} reaches the browser`)]
  if (existsSync(fromClient(thirdPartyFile))) texts.push(readOrFail(thirdPartyFile, `${name} derives code from others`))
  return {
    name,
    version: manifest.version,
    identifier: manifest.license,
    text: texts.join('\n\n'),
  }
}

function stylesheetPackage(name: string): Notice {
  return installedPackage(name, `node_modules/${name}`)
}

function bundlerPackage(name: string): Notice {
  const vite = createRequire(fromClient('package.json')).resolve('vite/package.json')
  return installedPackage(name, path.dirname(createRequire(vite).resolve(`${name}/package.json`)))
}

function withSuppliedText(notice: Notice): Notice {
  if (notice.text) return notice
  const supplied = (notices.licenseTexts as Record<string, string>)[notice.name]
  if (!supplied) {
    throw new Error(`${notice.name} ${notice.version} ships no license file. Add a text for it to licenseTexts in client/notices.json.`)
  }
  return { ...notice, text: readOrFail(supplied, `client/notices.json names it for ${notice.name}`) }
}

function copiedCode(): string[] {
  return notices.copied.map((copy) => {
    const text = readOrFail(copy.text, `client/notices.json names it for ${copy.path}`)
    if (!existsSync(fromClient(copy.path))) {
      throw new Error(`client/notices.json names the copied code ${copy.path}, which does not exist`)
    }
    return [
      `${copy.name} ${copy.version} (${copy.license}), copied into client/${copy.path}`,
      `Source: ${copy.source}`,
      '',
      text,
    ].join('\n')
  })
}

function section(notice: Notice): string {
  return `${notice.name} ${notice.version} (${notice.identifier ?? 'no identifier'})\n\n${notice.text}`
}

/** Joins the licenses of the bundled packages with the notices of client/notices.json into licenses.txt and lists the packages for the SBOM. */
function thirdPartyNotices(): Plugin {
  return {
    name: 'third-party-notices',
    generateBundle: {
      order: 'post',
      handler(options, bundle) {
        const bundled = bundle[bundledLicensesFile]
        if (bundled?.type !== 'asset') {
          throw new Error(`Vite wrote no ${bundledLicensesFile}`)
        }
        delete bundle[bundledLicensesFile]
        const packages = (JSON.parse(String(bundled.source)) as Notice[]).map(withSuppliedText)
        packages.push(...notices.stylesheetPackages.map(stylesheetPackage), ...notices.bundlerPackages.map(bundlerPackage))
        const sections = [...packages.map(section), ...copiedCode()]
        if (options.dir === fromClient('dist')) {
          const namesAndVersions = packages.map(({ name, version }) => ({ name, version }))
          writeFileSync(fromClient(bundledPackagesFile), JSON.stringify(namesAndVersions))
        }
        this.emitFile({
          type: 'asset',
          fileName: noticesFile,
          source: `Third-party notices of the Adunata client\n\n${sections.join(`\n\n${'='.repeat(72)}\n\n`)}\n`,
        })
      },
    },
  }
}

/** Ships the copyright notice and the SIL Open Font License of each font next to the font files. */
function fontLicenses(): Plugin {
  return {
    name: 'font-licenses',
    generateBundle() {
      for (const font of fonts) {
        this.emitFile({
          type: 'asset',
          fileName: `assets/LICENSE-${font}.txt`,
          source: readFileSync(path.resolve(import.meta.dirname, `node_modules/@fontsource-variable/${font}/LICENSE`)),
        })
      }
    },
  }
}

function readable(message: unknown): string {
  if (typeof message === 'string') return message
  if (message instanceof Error) return String(message)
  return inspect(message, { breakLength: Infinity, compact: true })
}

function recorded(message: unknown): string {
  try {
    return stripVTControlCharacters(readable(message)) || '(empty message)'
  } catch {
    return '(a message that could not be converted to text)'
  }
}

function recordingWarnings(logger: Logger, record: (message: unknown) => void): void {
  for (const level of ['warn', 'warnOnce', 'error'] as const) {
    const log = logger[level]
    logger[level] = (message: unknown, options) => {
      record(message)
      log(message as string, options)
    }
  }
}

/**
 * Lets a written build fail once Vite logged a warning or an error, after the warning has printed as usual.
 * Leaves a build that failed before writing its bundle with its own error.
 */
function failingOnWarnings(): Plugin {
  const warnings: string[] = []
  let warnedUnrecorded: boolean | undefined
  let logger: Logger
  let bundleWritten = false
  return {
    name: 'failing-on-warnings',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      logger = config.logger
      recordingWarnings(logger, (message) => {
        warnedUnrecorded ??= logger.hasWarned
        const warning = recorded(message)
        if (!warnings.includes(warning)) warnings.push(warning)
      })
    },
    writeBundle: {
      order: 'post',
      handler() {
        bundleWritten = true
      },
    },
    closeBundle: {
      order: 'post',
      handler() {
        warnedUnrecorded ??= logger.hasWarned
        if (bundleWritten && logger.hasWarned && !this.meta.watchMode) {
          const notice = warnedUnrecorded ? ['The build logged a warning or an error that the gate did not record.'] : []
          this.error(['The build fails, because it logged a warning or an error.', ...warnings, ...notice].join('\n'))
        }
      },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  return {
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: mode !== 'test',
        routeFileIgnorePattern: '\\.test\\.',
        quoteStyle: 'single',
        semicolons: false,
      }),
      react({ compiler: { logDiagnostics: true } }),
      tailwindcss(),
      fontLicenses(),
      thirdPartyNotices(),
      failingOnWarnings(),
    ],
    build: {
      license: { fileName: bundledLicensesFile },
      rolldownOptions: {
        output: {
          codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] },
        },
      },
    },
    html: command === 'build' ? { cspNonce: 'ADUNATA_CSP_NONCE' } : {},
    test: { setupFiles: ['src/testing/jsdom.ts'], testTimeout: 30_000 },
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: {
      port: Number(env.ADUNATA_VITE_PORT || 5173),
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://${env.ADNT_HTTP_LISTEN_ADDRESS || '127.0.0.1:8080'}`,
          headers: { origin: new URL(env.ADNT_HTTP_PUBLIC_URL || 'http://localhost:8080').origin },
        },
      },
    },
  }
})
