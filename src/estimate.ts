/**
 * Fixed-density heuristic token pricing for the context-injection breakdown.
 * Mirrors the shared estimator in `@deepseek-ai/dsh-token-meter` (which is not
 * exported as a public subpath), so `dsh-fast`'s system/tool figures match the
 * token meter's heuristic vocabulary: `ceil(chars / 4)` plus framing overhead.
 * These are protocol constants, not tunables — they must not drift from the
 * meter they mirror.
 * @module dsh-fast/estimate
 */

import type { EpochHeader, SystemMessage } from '@deepseek-ai/dsh-session'
import type { SystemPromptBreakdown } from './model.ts'

/** Fixed text-density estimate (chars per token). */
const CHARS_PER_TOKEN = 4

/** Role-field framing overhead added to every priced message. */
const ROLE_OVERHEAD = 4

/** Per-block structural overhead for JSON framing and type tags. */
const BLOCK_OVERHEAD = 4

/** One named system-prompt section (name + resolved text). */
export interface SystemSection {
  name: string
  text: string
}

/** A system-prompt bucket that this host can attribute to named sections. */
export type AttributableBucket = 'agentsMd' | 'skills'

/** Which tracked bucket a section name belongs to. */
function bucketOf(name: string): 'agentsMd' | 'skills' | 'persona' | 'other' {
  // The 0.2.x host registers the persona as two sections. `deployment:persona`
  // is the pre-0.2 name kept for the older peer line.
  if (/^deployment:persona(?:-(?:prefix|suffix))?$/u.test(name)) return 'persona'
  if (name.toLowerCase().includes('skill')) return 'skills'
  if (/agent|instructions?/iu.test(name)) return 'agentsMd'
  return 'other'
}

/** An empty breakdown (all buckets zeroed). */
function emptyBreakdown(): SystemPromptBreakdown {
  return {
    agentsMd: { tokens: 0, chars: 0, share: 0 },
    skills: { tokens: 0, chars: 0, share: 0 },
    persona: { tokens: 0, chars: 0, share: 0 },
    other: { tokens: 0, chars: 0, share: 0 },
    notSeparable: [],
  }
}

/**
 * Classify the named system-prompt sections into the AGENTS.md / skills /
 * persona / other buckets, with heuristic tokens and per-bucket shares. The
 * caller supplies either the real assembled sections (via the optional
 * `systemPrompt` service) or a single synthetic `{ name: 'other' }` section
 * carrying the rendered prompt, so the breakdown always sums to the system
 * prompt.
 * @param sections - named sections (never empty in practice).
 * @param options.notSeparable - buckets this host cannot attribute because it
 *   delivers them outside `systemPrompt.assemble().sections` (AGENTS.md is an
 *   `agent-instructions` user message; the skill catalog is a `skill-catalog`
 *   context message). A bucket that still received sections is not marked.
 * @returns the per-bucket breakdown.
 */
export function classifySystemSections(
  sections: readonly SystemSection[],
  options: { notSeparable?: readonly AttributableBucket[] } = {},
): SystemPromptBreakdown {
  const breakdown = emptyBreakdown()
  for (const section of sections) {
    const chars = section.text.length
    if (chars === 0) continue
    const bucket = breakdown[bucketOf(section.name)]
    bucket.chars += chars
    bucket.tokens += Math.ceil(chars / CHARS_PER_TOKEN)
  }
  const total = breakdown.agentsMd.tokens + breakdown.skills.tokens + breakdown.persona.tokens + breakdown.other.tokens
  if (total <= 0) return breakdown
  for (const bucket of [breakdown.agentsMd, breakdown.skills, breakdown.persona, breakdown.other] as const) {
    bucket.share = bucket.tokens / total
  }
  // Only buckets that stayed at zero are genuinely unobservable: a host that
  // still exposes one as a named section keeps its measured number.
  breakdown.notSeparable = (options.notSeparable ?? [])
    .filter(name => breakdown[name].tokens === 0)
  return breakdown
}

/**
 * Price the assembled system prompt (harness identity + persona + tool
 * guidance + plugin sections). 0.1.5-alpha.1 represents it as surface node 0
 * (a `system/message`) instead of the request envelope's `system` field, so
 * this mirrors `estimateSystemMessage` in `@deepseek-ai/dsh-token-meter`:
 * empty content prices as 0 ("no system prompt").
 * @param message - the effective system message, or undefined when none is active.
 * @returns heuristic system-prompt tokens; 0 when absent or empty.
 */
export function estimateSystemTokens(message: SystemMessage | undefined): number {
  if (message === undefined || message.content.length === 0) return 0
  let characters = 0
  for (const block of message.content) {
    characters += block.type === 'text' ? block.text.length : JSON.stringify(block).length
  }
  return Math.ceil(characters / CHARS_PER_TOKEN) + ROLE_OVERHEAD
}

/**
 * Price the legacy (<= 0.1.3-alpha.1) `EpochHeader.system` string. Kept as the
 * runtime fallback for the old peer line, where the prompt never reached the
 * surface and lived in the request envelope.
 * @param system - the legacy rendered prompt text, or undefined before any request.
 * @returns heuristic system-prompt tokens; 0 when absent.
 */
export function estimateLegacySystemTokens(system: string | undefined): number {
  if (system === undefined) return 0
  return Math.ceil(system.length / CHARS_PER_TOKEN) + ROLE_OVERHEAD
}

/**
 * Price the tool-schema part of the request envelope.
 * @param header - canonical request envelope, or undefined before any request.
 * @returns heuristic tool-schema tokens; 0 when absent or empty.
 */
export function estimateToolsTokens(header: EpochHeader | undefined): number {
  if (header?.tools === undefined || header.tools.length === 0) return 0
  return Math.ceil(JSON.stringify(header.tools).length / CHARS_PER_TOKEN) + BLOCK_OVERHEAD
}
