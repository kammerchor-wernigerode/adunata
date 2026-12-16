import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build, createLogger, normalizePath, type Logger, type Plugin, type PluginOption } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import clientConfig from './vite.config.ts'

type Log = { level: 'info' | 'warn' | 'error'; message: string }

function recordingLogger(logs: Log[]): Logger {
  const logger = createLogger('silent')
  return {
    ...logger,
    get hasWarned() {
      return logger.hasWarned
    },
    info(message, options) {
      logs.push({ level: 'info', message })
      logger.info(message, options)
    },
    warn(message, options) {
      logs.push({ level: 'warn', message })
      logger.warn(message, options)
    },
    warnOnce(message, options) {
      logs.push({ level: 'warn', message })
      logger.warnOnce(message, options)
    },
    error(message, options) {
      logs.push({ level: 'error', message })
      logger.error(message, options)
    },
  }
}

function messages(logs: Log[], ...levels: Log['level'][]): string {
  return logs
    .filter((log) => levels.includes(log.level))
    .map((log) => log.message)
    .join('\n')
}

const gateFailure = 'The build fails, because it logged a warning or an error.'

async function failureOf(building: Promise<void>): Promise<string> {
  try {
    await building
  } catch (error) {
    return (error as Error).message
  }
  throw new Error('The build passed')
}

function listedWarnings(failure: string): string[] {
  expect(failure).toContain(gateFailure)
  return failure.slice(failure.indexOf(gateFailure) + gateFailure.length).split('\n').slice(1)
}

async function buildWith(plugins: Plugin[], logs: Log[] = []): Promise<void> {
  const outDir = await mkdtemp(path.join(tmpdir(), 'adunata-client-build-'))
  try {
    await build({
      configFile: path.resolve(import.meta.dirname, 'vite.config.ts'),
      root: import.meta.dirname,
      mode: 'production',
      logLevel: 'silent',
      customLogger: recordingLogger(logs),
      plugins,
      build: { outDir, emptyOutDir: true },
    })
  } finally {
    await rm(outDir, { recursive: true, force: true })
  }
}

function warning(text: string): Plugin {
  return {
    name: 'warning',
    buildStart() {
      this.warn(text)
    },
  }
}

function earlyWarning(text: string): Plugin {
  return {
    name: 'early-warning',
    enforce: 'pre',
    configResolved(config) {
      config.logger.warn(text)
    },
  }
}

function lateWarning(text: string): Plugin {
  let logger: Logger
  return {
    name: 'late-warning',
    configResolved(config) {
      logger = config.logger
    },
    closeBundle: {
      order: 'post',
      handler() {
        logger.warn(text)
      },
    },
  }
}

function warningThenError(warningText: string, errorText: string): Plugin {
  return {
    name: 'warning-then-error',
    generateBundle() {
      this.warn(warningText)
      throw new Error(errorText)
    },
  }
}

function slowTransform(milliseconds: number): Plugin {
  let blocked = false
  return {
    name: 'slow-transform',
    transform() {
      if (blocked) return
      blocked = true
      const end = Date.now() + milliseconds
      while (Date.now() < end);
    },
  }
}

/** Builds no code of the app, so that the link stage stays far below the slow transform, as rolldown's note demands. */
function emptyApp(): Plugin {
  const entry = normalizePath(path.resolve(import.meta.dirname, 'src/main.tsx'))
  let replaced = false
  return {
    name: 'empty-app',
    load(id) {
      if (id !== entry) return null
      replaced = true
      return ''
    },
    buildEnd(error) {
      if (!error && !replaced) this.error(`The build never loaded the entry ${entry}`)
    },
  }
}

function nonStringWarning(text: string): Plugin {
  let logger: Logger
  return {
    name: 'non-string-warning',
    configResolved(config) {
      logger = config.logger
    },
    buildStart() {
      logger.warn(new Error(text) as unknown as string)
    },
  }
}

async function flattened(options: PluginOption[]): Promise<{ name: string }[]> {
  const plugins: { name: string }[] = []
  for (const option of options) {
    const plugin = await option
    if (Array.isArray(plugin)) plugins.push(...(await flattened(plugin)))
    else if (plugin) plugins.push(plugin)
  }
  return plugins
}

const buildTimeout = 120_000
const slowness = 4_000

describe('client build', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('fails on a warning and names it', async () => {
    const failure = await failureOf(buildWith([emptyApp(), warning('warning of buildStart 4f1c')]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('warning of buildStart 4f1c')])
  }, buildTimeout)

  it('fails on a warning logged while Vite resolves the config', async () => {
    const logs: Log[] = []
    const failure = await failureOf(buildWith([emptyApp(), earlyWarning('early warning 1a2b')], logs))
    expect(listedWarnings(failure)).toEqual([])
    expect(logs.filter((log) => log.level === 'warn').map((log) => log.message)).toEqual(['early warning 1a2b'])
  }, buildTimeout)

  it('fails on a warning that another plugin logs in closeBundle', async () => {
    const failure = await failureOf(buildWith([emptyApp(), lateWarning('late warning 9b2e')]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('late warning 9b2e')])
  }, buildTimeout)

  it('fails on a warning that is no string and names it', async () => {
    const failure = await failureOf(buildWith([emptyApp(), nonStringWarning('non-string warning 3c7d')]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('non-string warning 3c7d')])
  }, buildTimeout)

  it('reports the error of a failed build next to a warning', async () => {
    const logs: Log[] = []
    const failure = await failureOf(buildWith([emptyApp(), warningThenError('warning before error 7d3a', 'error of generateBundle 2c8f')], logs))
    expect(failure).toContain('error of generateBundle 2c8f')
    expect(failure).not.toContain(gateFailure)
    expect(messages(logs, 'warn')).toContain('warning before error 7d3a')
  }, buildTimeout)

  it('passes when rolldown notes slow plugins', async () => {
    const logs: Log[] = []
    await buildWith([emptyApp(), slowTransform(slowness)], logs)
    expect(messages(logs, 'info', 'warn')).toContain('[PLUGIN_TIMINGS]')
  }, buildTimeout)

  it('fails on a warning when rolldown notes slow plugins', async () => {
    const failure = await failureOf(buildWith([emptyApp(), slowTransform(slowness), warning('warning of slow build 5e6b')]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('warning of slow build 5e6b')])
  }, buildTimeout)

  it('keeps the gate as its last plugin', async () => {
    const resolved = clientConfig({ command: 'build', mode: 'production', isSsrBuild: false, isPreview: false })
    const last = (await flattened(resolved.plugins ?? [])).at(-1)
    expect(last).toMatchObject({ name: 'failing-on-warnings', enforce: 'post' })
  })
})
