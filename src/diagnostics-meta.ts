/**
 * v2.0 P0 diagnostics metadata for `dsh-fast`:
 * - Emits `host_version / parser_mode (exact|fallback)`.
 * - Restores `agent-instructions` (AGENTS.md) and `skill-catalog` buckets from
 *   session context messages when the host delivers them outside systemPrompt.
 * - Aligns Token/Cache accounting formula with `dsh-observe`.
 *
 * @module dsh-fast/diagnostics-meta
 */

import type { CacheStats, PromptBucket } from './model.ts'

export type ParserMode = 'exact' | 'fallback'

export interface HostParserMeta {
  readonly hostVersion: string
  readonly parserMode: ParserMode
}

/** Detect whether the host provides exact structured sections or requires fallback parsing. */
export function detectParserMode(hostVersion: string | undefined, hasStructuredSections: boolean): HostParserMeta {
  const normalized = hostVersion?.trim() || 'unknown'
  return {
    hostVersion: normalized,
    parserMode: hasStructuredSections ? 'exact' : 'fallback',
  }
}

export interface ContextMessageLike {
  readonly source?: { readonly kind?: string }
  readonly text: string
}

export interface RestoredContextBuckets {
  readonly agentInstructions: PromptBucket
  readonly skillCatalog: PromptBucket
}

const CHARS_PER_TOKEN = 4

/**
 * Restore `agent-instructions` and `skill-catalog` token/char buckets from
 * session context messages delivered outside `systemPrompt.assemble().sections`.
 */
export function extractContextBucketsFromMessages(
  messages: readonly ContextMessageLike[],
  totalContextTokens: number,
): RestoredContextBuckets {
  let agentChars = 0
  let skillChars = 0
  for (const msg of messages) {
    const kind = msg.source?.kind
    if (kind === 'agent-instructions') agentChars += msg.text.length
    else if (kind === 'skill-catalog') skillChars += msg.text.length
  }
  const agentTokens = agentChars === 0 ? 0 : Math.ceil(agentChars / CHARS_PER_TOKEN)
  const skillTokens = skillChars === 0 ? 0 : Math.ceil(skillChars / CHARS_PER_TOKEN)
  const denom = Math.max(0, totalContextTokens)
  return {
    agentInstructions: {
      tokens: agentTokens,
      chars: agentChars,
      share: denom > 0 ? agentTokens / denom : 0,
    },
    skillCatalog: {
      tokens: skillTokens,
      chars: skillChars,
      share: denom > 0 ? skillTokens / denom : 0,
    },
  }
}

/**
 * Align Token/Cache accounting with `dsh-observe`:
 * `hitRate = cacheRead / (input + cacheRead + cacheWrite)`.
 */
export function alignTokenCacheAccounting(usage: {
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens?: number
  readonly cacheWriteTokens?: number
}): CacheStats {
  const inputTokens = Math.max(0, usage.inputTokens)
  const outputTokens = Math.max(0, usage.outputTokens)
  const cacheReadTokens = Math.max(0, usage.cacheReadTokens ?? 0)
  const cacheWriteTokens = Math.max(0, usage.cacheWriteTokens ?? 0)
  const denom = inputTokens + cacheReadTokens + cacheWriteTokens
  return {
    inputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    outputTokens,
    hitRate: denom === 0 ? null : cacheReadTokens / denom,
  }
}
