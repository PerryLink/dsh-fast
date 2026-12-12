// scripts/loader-runner.mjs — real Loader composition runner (community
// five-layer model, layer 4). An independent process boots a real Context,
// mounts the vendored Loader with the Include builtin, reads the given
// cordis.yml (service rows + plugin row + config), then asserts the plugin's
// contributions through the authoritative registries and executes one real
// behavior. dsh-fast injects commands, tools, and storageDomain, so the
// composition carries the real storage seam (dsh-storage + the JSON backend +
// dsh-storage-domain) alongside the harness services.
//
// Usage: node scripts/loader-runner.mjs <cordis.yml>
// Exit 0 prints DSH_LOADER_RESULT <json>; any assertion or load failure exits
// non-zero with the reason on stderr (used by the invalid-config and
// default-export regression cases).

import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import { buildSessionHeader, checkSessionLog, SessionId } from '@deepseek-ai/dsh-session'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const configArgument = process.argv[2]
if (configArgument === undefined) {
  console.error('usage: loader-runner.mjs <cordis.yml>')
  process.exit(2)
}

const configPath = resolve(configArgument)
// Resolve bare package rows from this repository's dependency tree so the
// composition works with config files written anywhere (e.g. a temp dir).
const configRequire = createRequire(resolve(import.meta.dirname, '../package.json'))

// 0.3.0-alpha.1 removed `ctx.sessions.create`: build array-backed data, bound to
// the mounted `sessionData` service, and publish it through
// prepare/enter/announce inside one effect. Synchronous and store-owned, which
// is what the composition needs for /fast.
function createLiveSession(context, id) {
  const sessionData = context.get('sessionData')
  if (sessionData === undefined) throw new Error('Loader composition: sessionData service is missing')
  const data = new ArraySessionData(checkSessionLog(id, buildSessionHeader(id), undefined, undefined, 'snapshot'), sessionData)
  const session = context.sessions.prepare(data, { mode: 'create' })
  context.effect(function* () {
    yield context.sessions.enter(session)
    context.sessions.announce(session)
  }, 'test: createLiveSession')
  return session
}

const ctx = new Context()
try {
  ctx.baseUrl = `${pathToFileURL(dirname(configPath)).href}/`
  await ctx.plugin(Loader)
  ctx.loader.internal = /** @type {any} */ ({
    version: 'v2',
    async import(specifier) {
      if (specifier.startsWith('file:')) return import(specifier)
      if (specifier.startsWith('node:')) return import(specifier)
      const absolute = /^([a-zA-Z]:)?[\\/]/u.test(specifier)
      return import(pathToFileURL(absolute ? specifier : configRequire.resolve(specifier)).href)
    },
  })
  ctx.loader.builtins.include = Include
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()
  // cordis 4.1.0 no longer rejects loader.await() when a row fails to apply:
  // the error settles on that row's fiber. Await every row fiber so an invalid
  // config still fails loud here (the invalid-config cases assert a non-zero exit).
  for (const entry of ctx.loader.entries()) await entry.fiber

  // Authoritative registries carry the plugin's contributions.
  const schemas = ctx.tools.getAll()
  if (!schemas.some(schema => schema.name === 'fast_report')) {
    throw new Error('Loader composition: fast_report tool is missing from the tools registry')
  }
  const session = createLiveSession(ctx, SessionId('dsh-fast-loader-runner'))
  const agent = /** @type {any} */ ({
    id: session.id,
    options: { provider: 'deepseek', model: 'demo-model' },
    session,
    inbox: {},
    status: 'idle',
    ctx,
    cancel: () => undefined,
    whenIdle: async () => undefined,
    runMaintenance: async (task) => task(new AbortController().signal),
    send: () => undefined,
    followup: () => undefined,
    steer: () => undefined,
    inject: () => undefined,
  })
  if (ctx.commands.list(agent).find(entry => entry.name === 'fast') === undefined) {
    throw new Error('Loader composition: /fast command is missing from the commands registry')
  }

  // Real behavior: the /fast command through the real commands service.
  const execution = await ctx.commands.execute(agent, '/fast', [], new AbortController().signal)
  const text = execution?.result?.text ?? ''
  if (!text.includes('dsh-fast')) {
    throw new Error(`Loader composition: /fast returned ${JSON.stringify(execution?.result)}`)
  }

  const summary = {
    tools: schemas.map(schema => schema.name),
    command: text.split('\n')[0],
  }
  process.stdout.write(`DSH_LOADER_RESULT ${JSON.stringify(summary)}\n`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
} finally {
  await ctx.fiber.dispose()
}
