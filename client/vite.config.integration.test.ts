import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inspect } from 'node:util'
import { build, createLogger, normalizePath, type Logger, type Plugin, type PluginOption } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import clientConfig from './vite.config.ts'

type Log = { level: 'info' | 'warn' | 'error'; message: unknown }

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
    .map((log) => String(log.message))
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

const slowPluginsNote = '[PLUGIN_TIMINGS] slow plugins 3e9a'

function noteAfterGate(): Plugin {
  return {
    name: 'note-after-gate',
    configResolved(config) {
      const gate = config.plugins.find((plugin) => plugin.name === 'failing-on-warnings')
      if (typeof gate?.closeBundle !== 'object') throw new Error('The build has no plugin failing-on-warnings with a handler of closeBundle')
      const decide = gate.closeBundle.handler
      gate.closeBundle.handler = async function (error) {
        try {
          await decide.call(this, error)
        } finally {
          this.warn({ code: 'PLUGIN_TIMINGS', message: slowPluginsNote })
        }
      }
    },
  }
}

/** Builds no code of the app, so that every test of the gate stays independent of the code of the app. */
function emptyApp(): Plugin {
  const entries = ['src/main.tsx', 'src/index.css'].map((file) => normalizePath(path.resolve(import.meta.dirname, file)))
  const missing = new Set(entries)
  return {
    name: 'empty-app',
    load(id) {
      if (!entries.includes(id)) return null
      missing.delete(id)
      return ''
    },
    buildEnd(error) {
      if (!error && missing.size > 0) this.error(`The build never loaded ${[...missing].join(', ')}`)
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

function repeatedWarning(level: 'warn' | 'warnOnce' | 'error', text: string): Plugin {
  let logger: Logger
  return {
    name: 'repeated-warning',
    configResolved(config) {
      logger = config.logger
    },
    buildStart() {
      logger[level](text)
      logger[level](text)
    },
  }
}

function objectWarnings(level: 'warn' | 'warnOnce' | 'error', objects: object[]): Plugin {
  let logger: Logger
  return {
    name: 'object-warnings',
    configResolved(config) {
      logger = config.logger
    },
    buildStart() {
      for (const object of objects) logger[level](object as unknown as string)
    },
  }
}

function keptLoggerWarning(keptText: string, text: string): Plugin {
  let kept: Logger['warn']
  let logger: Logger
  return {
    name: 'kept-logger-warning',
    enforce: 'pre',
    configResolved(config) {
      logger = config.logger
      kept = config.logger.warn.bind(config.logger)
    },
    buildStart() {
      kept(keptText)
      logger.warn(text)
    },
  }
}

function recordingNotices(record: (bundlerPackages: Set<string>, notices: string) => void): Plugin {
  return {
    name: 'recording-notices',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const moduleIds = Object.values(bundle).flatMap((output) => (output.type === 'chunk' ? output.moduleIds : []))
        const packageNames = moduleIds.flatMap((id) => /^\0((?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1] ?? [])
        const licenses = bundle['licenses.txt']
        if (licenses?.type !== 'asset') throw new Error('The bundle holds no licenses.txt')
        record(new Set(packageNames), String(licenses.source))
      },
    },
  }
}

async function flattened(options: PluginOption[]): Promise<Plugin[]> {
  const plugins: Plugin[] = []
  for (const option of options) {
    const plugin = await option
    if (Array.isArray(plugin)) plugins.push(...(await flattened(plugin)))
    else if (plugin) plugins.push(plugin)
  }
  return plugins
}

const buildTimeout = 120_000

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
    expect(listedWarnings(failure)).toEqual(['The build logged a warning or an error that the gate did not record.'])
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

  it.each(['warn', 'warnOnce', 'error'] as const)('names a repeated message of %s once', async (level) => {
    const text = `repeated ${level} 8a4f`
    const failure = await failureOf(buildWith([emptyApp(), repeatedWarning(level, text)]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining(text)])
  }, buildTimeout)

  it.each(['warn', 'warnOnce', 'error'] as const)('fails on a warning of %s that is an object, names it and passes it on', async (level) => {
    const logs: Log[] = []
    const object = { message: 'object warning 6d1e' }
    const prototypeless = Object.assign(Object.create(null) as object, { message: 'prototypeless warning 2f9a' })
    const failure = await failureOf(buildWith([emptyApp(), objectWarnings(level, [object, prototypeless])], logs))
    const listed = listedWarnings(failure)
    expect(listed).toEqual([expect.stringContaining('object warning 6d1e'), expect.stringContaining('prototypeless warning 2f9a')])
    expect(listed.join('\n')).not.toContain('[object Object]')
    const passedOn = logs.filter((log) => typeof log.message === 'object').map((log) => log.message)
    expect(passedOn).toHaveLength(2)
    expect(passedOn[0]).toBe(object)
    expect(passedOn[1]).toBe(prototypeless)
  }, buildTimeout)

  it('fails on a warning that cannot be converted to text and passes it on', async () => {
    const logs: Log[] = []
    const unconvertible = {
      [inspect.custom]() {
        throw new Error('conversion fails 0e5c')
      },
    }
    const failure = await failureOf(buildWith([emptyApp(), objectWarnings('warn', [unconvertible])], logs))
    expect(listedWarnings(failure)).toEqual(['(a message that could not be converted to text)'])
    expect(logs.find((log) => typeof log.message === 'object')?.message).toBe(unconvertible)
  }, buildTimeout)

  it('names a warning that is an array of seven entries on one line', async () => {
    const entries = ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7']
    const failure = await failureOf(buildWith([emptyApp(), objectWarnings('warn', [entries])]))
    const listed = listedWarnings(failure)
    expect(listed).toHaveLength(1)
    for (const entry of entries) expect(listed[0]).toContain(entry)
  }, buildTimeout)

  it.each(['', '\u001b[33m\u001b[39m'])('names an empty warning %j as an empty message', async (text) => {
    const failure = await failureOf(buildWith([emptyApp(), repeatedWarning('warn', text)]))
    expect(listedWarnings(failure)).toEqual(['(empty message)'])
  }, buildTimeout)

  it('notes a warning logged through a logger a plugin kept', async () => {
    const failure = await failureOf(buildWith([emptyApp(), keptLoggerWarning('kept warning 4b8d', 'recorded warning 1c6f')]))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('recorded warning 1c6f'), 'The build logged a warning or an error that the gate did not record.'])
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
    await buildWith([emptyApp(), noteAfterGate()], logs)
    expect(messages(logs, 'warn')).toContain(slowPluginsNote)
  }, buildTimeout)

  it('fails on a warning when rolldown notes slow plugins', async () => {
    const logs: Log[] = []
    const failure = await failureOf(buildWith([emptyApp(), noteAfterGate(), warning('warning of slow build 5e6b')], logs))
    expect(listedWarnings(failure)).toEqual([expect.stringContaining('warning of slow build 5e6b')])
    expect(messages(logs, 'warn')).toContain(slowPluginsNote)
  }, buildTimeout)

  it('names each package whose runtime code the bundler adds to the client in the notices', async () => {
    let bundlerPackages = new Set<string>()
    let notices = ''
    await buildWith([
      recordingNotices((packages, text) => {
        bundlerPackages = packages
        notices = text
      }),
    ])
    expect(bundlerPackages).toContain('vite')
    const namesInNotices = Array.from(notices.matchAll(/^(\S+) \d\S* \(/gm), ([, name]) => name)
    expect(namesInNotices).toEqual(expect.arrayContaining([...bundlerPackages]))
    expect(notices).toContain('Copyright (c) 2020 Evan Wallace')
  }, buildTimeout)

  it('keeps the gate as its last plugin', async () => {
    const resolved = clientConfig({ command: 'build', mode: 'production', isSsrBuild: false, isPreview: false })
    const plugins = await flattened(resolved.plugins ?? [])
    expect(plugins.at(-1)).toMatchObject({ name: 'failing-on-warnings', apply: 'build', enforce: 'post' })
    expect(plugins.filter((plugin) => plugin.name === 'failing-on-warnings')).toHaveLength(1)
  })
})
