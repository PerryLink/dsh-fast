/**
 * Owned JSON data model shared by the `/fast` command, the `fast_report` tool,
 * and the `dsh_fast` storage-domain history. Everything here is plain lossless-JSON
 * data already detached from live harness objects, so a `FastSnapshot` is
 * exactly what gets written to the storage domain and a `FastReport` is exactly
 * what the model-facing tool returns. No Cordis/Session reference crosses the
 * tool or storage boundary.
 * @module dsh-fast/model
 */

/** One session-load measurement: how a session became ready to serve. */
export interface LoadStats {
  /** `open` for a fresh session, `restore` for a resumed/seeded one. */
  kind: 'open' | 'restore'
  /** Number of restored/replayed seed events at construction (0 for a fresh open). */
  seedEvents: number
  /** Publication-to-first-request latency in milliseconds; `null` before the first request. */
  timeToFirstRequestMs: number | null
}

/** One durable sample persisted to the storage domain, with its capture time. */
export interface StoredSample {
  at: number
  snapshot: FastSnapshot
}

/** Spill-hit statistics derived from the durable tool results. */
export interface SpillStats {
  /** Tool results detected as spilled to a session-scoped artifact (best-effort heuristic). */
  detectedSpilledResults: number
  /** Always true: spill detection reads the durable notice marker, not a dedicated event. */
  heuristic: boolean
}

/** Compaction count and trigger attribution over the durable log. */
export interface CompactionStats {
  /** Total compaction attempts (one `compaction/start` each). */
  count: number
  /** Compactions started by a slash command (`sourceCommandId` present). */
  manual: number
  /** Compactions started by automatic pressure (`sourceCommandId` absent). */
  automatic: number
  /** Sum of `shadowedTokenCount` across completed summaries. */
  shadowedTokens: number
}

/** One named bucket of the injected system prompt. */
export interface PromptBucket {
  /** Heuristic token estimate for this bucket (`ceil(chars / 4)`). */
  tokens: number
  /** Raw character count of the bucket's sections. */
  chars: number
  /** Fraction of the total system-prompt bucket tokens (0 when the total is 0). */
  share: number
}

/** A system-prompt bucket whose source this host does not expose as a section. */
export type NotSeparableBucket = 'agentsMd' | 'skills'

/** The system-prompt breakdown: AGENTS.md / skills / persona / other named sections. */
export interface SystemPromptBreakdown {
  /** Sections that carry agent instructions (AGENTS.md-style); 0 when unobservable. */
  agentsMd: PromptBucket
  /** Sections that carry skill content; 0 when unobservable. */
  skills: PromptBucket
  /** The `deployment:persona-prefix` / `deployment:persona-suffix` sections. */
  persona: PromptBucket
  /** Harness identity, tool guidance, and any unclassified sections. */
  other: PromptBucket
  /**
   * Buckets this host delivers outside `systemPrompt.assemble().sections`
   * (AGENTS.md as an `agent-instructions` user message, the skill catalog as a
   * `skill-catalog` context): their values stay 0 and surfaces label them
   * "not separable on this host" instead of presenting the 0 as a measurement.
   */
  notSeparable: NotSeparableBucket[]
}

/** Context-injection volume: where the request context's tokens live. */
export interface ContextStats {
  /** Canonical current pressure (token-meter total), or the heuristic header+surface sum. */
  totalTokens: number
  /** Assembled system-prompt tokens — harness identity, persona, tool guidance, and plugin sections. */
  systemTokens: number
  /** Tool-schema tokens. */
  toolSchemaTokens: number
  /** Conversation-surface tokens (message history; the system prompt is priced separately). */
  surfaceTokens: number
  /** `systemTokens / totalTokens` (0 when the total is 0). */
  systemShare: number
  /** `toolSchemaTokens / totalTokens` (0 when the total is 0). */
  toolsShare: number
  /** `surfaceTokens / totalTokens` (0 when the total is 0). */
  surfaceShare: number
  /** Per-section system-prompt breakdown (AGENTS.md / skills / persona / other). */
  systemBreakdown: SystemPromptBreakdown
}

/** LLM cache accounting aggregated from `assistant/message` usage. */
export interface CacheStats {
  inputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
  /** `cacheRead / (input + cacheRead + cacheWrite)`; `null` when the denominator is 0. */
  hitRate: number | null
}

/** The complete metric snapshot persisted to the storage domain. */
export interface FastSnapshot {
  load: LoadStats
  spill: SpillStats
  compaction: CompactionStats
  context: ContextStats
  cache: CacheStats
}

/** The complete model- and human-facing report (`/fast` and `fast_report`). */
export interface FastReport extends FastSnapshot {
  /** `dsh-fast`. */
  generator: string
  /** Plugin version. */
  version: string
  /** Sanitized session identity. */
  sessionId: string
  /** Epoch milliseconds of report generation. */
  generatedAt: number
  /** Optimization suggestions, already localized to plain strings. */
  suggestions: string[]
  /** Sanitized session working directory; present only when `privacy.includeCwd` is enabled. */
  cwd?: string
}
