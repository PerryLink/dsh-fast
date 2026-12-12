/**
 * Shared test harness: REAL Cordis `Context`, REAL `SessionStore`/`Session`,
 * the REAL storage seam (dsh-storage + dsh-storage-json backend + the
 * dsh-storage-domain facility) rooted in a per-mount temp directory, the REAL
 * commands and tools registries (SystemPrompt/ToolRuntime/CommandRuntime), the
 * REAL `SessionProjection` registry, and the REAL `TokenMeter` from the
 * 0.3.0-alpha.1 peers. Nothing here is a hand-written mock of a service.
 *
 * On 0.3.0-alpha.1 `ctx.sessions.create` and `Session.create` are gone; the
 * helpers below build the same synchronous fixture objects from
 * `ArraySessionData` + `checkSessionLog` + `buildSessionHeader` and publish
 * live Sessions through `ctx.sessions.prepare` + `enter` + `announce`.
 * `ArraySessionData` also binds the `sessionData` service that creates it, so
 * every base mounts a provider first and every constructor call passes it.
 * @module dsh-fast/test/harness
 */

import { Context } from '@deepseek-ai/cordis'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import SessionStore, { Session as DetachedSession } from '@deepseek-ai/dsh-session-store'
import { ArraySessionData, type SessionDataService } from '@deepseek-ai/dsh-session-data'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import {
  buildSessionHeader,
  checkSessionLog,
  SessionId,
  type Session,
  type SessionEvent,
  type SessionHeader,
  type SessionHeaderMeta,
  type SessionLogOffset,
} from '@deepseek-ai/dsh-session'
import Storage from '@deepseek-ai/dsh-storage'
import { apply as jsonApply, Config as jsonConfig } from '@deepseek-ai/dsh-storage-json'
import { apply as domainApply, Config as domainConfig } from '@deepseek-ai/dsh-storage-domain'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import CommandRuntime from '@deepseek-ai/dsh-commands'
import SessionProjection from '@deepseek-ai/dsh-session-projection'
import TokenMeter from '@deepseek-ai/dsh-token-meter'
import type { Agent } from '@deepseek-ai/dsh-agent'

/** Everything a mounted base hands back to a test. */
export interface BaseHarness {
  /** The mounting context (session store + storage domain + tools + commands + meter). */
  readonly ctx: Context
  /** A real session created on the mounted store. */
  readonly session: Session
  /** A minimal real-shaped agent pointing at the session (for scoped resolution). */
  readonly agent: Agent
  /** The storage backend root (owned by the caller; delete on teardown). */
  readonly root: string
}

/** Options for {@link createLiveSession}. */
export interface LiveSessionOptions {
  /** Complete header; overrides `meta` when supplied. */
  readonly header?: SessionHeader
  /** Header metadata used to build the header when `header` is omitted. */
  readonly meta?: SessionHeaderMeta
  /** Seed events for a restored/forked-looking live session. */
  readonly seed?: readonly SessionEvent[]
  /** Exact inherited prefix length for a seeded header. */
  readonly inheritedEventCount?: SessionLogOffset
}

/**
 * Publish a live Session on the alpha.4 API: build the data synchronously and
 * hand it to `ctx.sessions.prepare`, then enter/announce it inside one effect
 * (the removed `ctx.sessions.create` replacement).
 * @param ctx - context that owns the session effect.
 * @param id - explicit session id (the new API mints none).
 * @param options - header/seed overrides.
 * @returns the entered and announced Session.
 */
export function createLiveSession(ctx: Context, id: SessionId, options: LiveSessionOptions = {}): Session {
  const sessionData = ctx.get('sessionData')
  if (sessionData === undefined) {
    throw new Error('harness: createLiveSession requires the sessionData service (mount PersistedSessionDataService first)')
  }
  const header = options.header ?? buildSessionHeader(id, options.meta)
  const data = new ArraySessionData(checkSessionLog(id, header, options.seed, options.inheritedEventCount, 'snapshot'), sessionData)
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.effect(function* () {
    yield ctx.sessions.enter(session)
    ctx.sessions.announce(session)
  }, 'test: createLiveSession')
  return session
}

/**
 * Store-less context owning the `sessionData` service detached sessions bind.
 * A detached Session needs the binding, not a mounted store or persistence.
 */
let detachedSessionData: SessionDataService | undefined

/** The `sessionData` service detached sessions bind (created once per module). */
function detachedDataService(): SessionDataService {
  detachedSessionData ??= new PersistedSessionDataService(new Context())
  return detachedSessionData
}

/**
 * Construct a detached (store-less) Session, replacing the removed
 * `Session.create` static factory used by the collector unit tests.
 * @param id - explicit session id.
 * @param seed - optional replay events, contiguous from seq 0.
 * @returns the detached Session.
 */
export function createDetachedSession(id: SessionId, seed?: readonly SessionEvent[]): Session {
  const data = new ArraySessionData(checkSessionLog(id, buildSessionHeader(id), seed, undefined, 'snapshot'), detachedDataService())
  return DetachedSession.fromData(data, { mode: 'create' })
}

/**
 * Mount the real services the plugin injects, plus a real session and a
 * minimal agent for scoped command/tool resolution. The storage backend is the
 * real JSON backend rooted in a fresh temp directory.
 * @param sessionId - session id to create (defaults to `fast-harness`).
 * @param options.withTokenMeter - compose the TokenMeter service (default true;
 *   false exercises the documented heuristic-token degradation).
 * @param options.withSystemPrompt - compose the SystemPrompt service (default
 *   true; false exercises the single-bucket degradation).
 * @returns the mounted base.
 */
export async function mountBase(
  sessionId = 'fast-harness',
  options: { withTokenMeter?: boolean; withSystemPrompt?: boolean } = {},
): Promise<BaseHarness> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  // 0.3: SessionStore registers its kernel states on `sessionData` and
  // `ArraySessionData` binds the creating service; mount the provider first.
  await ctx.plugin(PersistedSessionDataService)
  const session = createLiveSession(ctx, SessionId(sessionId))
  await ctx.plugin(Storage)
  const root = await mkdtemp(path.join(tmpdir(), 'fast-test-'))
  await ctx.plugin({ apply: jsonApply, Config: jsonConfig, inject: ['storage'] }, { root })
  await ctx.plugin({ apply: domainApply, Config: domainConfig, inject: ['storage'] }, { backend: 'json' })
  // SystemPrompt injects `sessionProjections`, so the registry must be mounted
  // before it; TokenMeter uses the same registry.
  await ctx.plugin(SessionProjection)
  if (options.withSystemPrompt !== false) await ctx.plugin(SystemPrompt, { personaPrefix: '' })
  await ctx.plugin(ToolRuntime)
  // ToolRuntime resolves every lookup against a root registry on 0.2.3-alpha.4;
  // the native root keeps `ctx.tools.get()`/`getAll()` dispatchable in tests.
  await ctx.plugin(NativeToolRegistry)
  await ctx.plugin(CommandRuntime)
  if (options.withTokenMeter !== false) {
    await ctx.plugin(TokenMeter)
    if (ctx.get('tokenMeter') === undefined) {
      throw new Error('harness: TokenMeter did not mount (sessionProjections registry missing)')
    }
  }
  const agent = {
    session,
    status: 'idle',
    options: {},
    reserveTurnAdmission: () => () => undefined,
  } as unknown as Agent
  return { ctx, session, agent, root }
}

/** Remove the temp root a base was mounted on (only own mkdtemp dirs). */
export async function unmountBase(base: BaseHarness): Promise<void> {
  const expected = path.join(tmpdir(), 'fast-test-')
  if (!base.root.startsWith(expected)) throw new Error(`refusing to remove non-harness dir: ${base.root}`)
  await rm(base.root, { recursive: true, force: true })
}

/** A cast append that accepts any lossless-JSON event data (test fixtures). */
export type AppendAny = (type: string, data: unknown, opts?: { surfaceOp: 'append' }) => unknown

/** Append any event through a real Session, bypassing the typed surface (fixtures only). */
export function appendAny(session: Session): AppendAny {
  return session.append.bind(session) as unknown as AppendAny
}
