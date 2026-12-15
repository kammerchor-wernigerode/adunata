import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build, createLogger, type Logger, type Plugin } from 'vite'
import { describe, expect, it } from 'vitest'

type Log = { level: 'info' | 'warn' | 'error'; message: string }

function recordingLogger(logs: Log[]): Logger {
  const logger = createLogger()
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

async function buildWith(plugins: Plugin[], logs: Log[] = []): Promise<void> {
  const outDir = await mkdtemp(path.join(tmpdir(), 'adunata-client-build-'))
  try {
    await build({
      configFile: path.resolve(import.meta.dirname, 'vite.config.ts'),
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
  const entry = path.resolve(import.meta.dirname, 'src/main.tsx')
  return {
    name: 'empty-app',
    load(id) {
      return id === entry ? '' : null
    },
  }
}

const buildTimeout = 120_000
const slowness = 4_000

describe('client build', () => {
  it('fails on a warning and names it', async () => {
    await expect(buildWith([warning('warning of buildStart 4f1c')])).rejects.toThrow('warning of buildStart 4f1c')
  }, buildTimeout)

  it('fails on a warning logged while Vite resolves the config', async () => {
    await expect(buildWith([earlyWarning('early warning 1a2b')])).rejects.toThrow('The build fails, because it logged a warning or an error.')
  }, buildTimeout)

  it('fails on a warning that another plugin logs in closeBundle', async () => {
    await expect(buildWith([lateWarning('late warning 9b2e')])).rejects.toThrow('late warning 9b2e')
  }, buildTimeout)

  it('reports the error of a failed build next to a warning', async () => {
    const logs: Log[] = []
    await expect(buildWith([warningThenError('warning before error 7d3a', 'error of generateBundle 2c8f')], logs)).rejects.toThrow(
      'error of generateBundle 2c8f',
    )
    expect(messages(logs, 'warn')).toContain('warning before error 7d3a')
  }, buildTimeout)

  it('passes when rolldown notes slow plugins', async () => {
    const logs: Log[] = []
    await buildWith([emptyApp(), slowTransform(slowness)], logs)
    expect(messages(logs, 'info', 'warn')).toContain('[PLUGIN_TIMINGS]')
  }, buildTimeout)

  it('fails on a warning when rolldown notes slow plugins', async () => {
    await expect(buildWith([emptyApp(), slowTransform(slowness), warning('warning of slow build 5e6b')])).rejects.toThrow(
      'warning of slow build 5e6b',
    )
  }, buildTimeout)
})
