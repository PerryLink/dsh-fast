/**
 * v2.0 P0 tests: O(1) RingBuffer, `host_version / parser_mode (exact|fallback)`,
 * restored `agent-instructions` / `skill-catalog` buckets, and Token/Cache alignment.
 */

import { describe, expect, it } from 'vitest'
import { RingBuffer } from '../src/ring-buffer.ts'
import {
  alignTokenCacheAccounting,
  detectParserMode,
  extractContextBucketsFromMessages,
} from '../src/diagnostics-meta.ts'

describe('RingBuffer', () => {
  it('overwrites oldest entries in O(1) and preserves chronological order', () => {
    const rb = new RingBuffer<number>(3)
    rb.push(1)
    rb.push(2)
    rb.push(3)
    rb.push(4)
    expect(rb.size).toBe(3)
    expect(rb.latest()).toBe(4)
    expect(rb.toArray()).toEqual([2, 3, 4])
  })
})

describe('diagnostics-meta', () => {
  it('emits host_version and exact/fallback parser_mode', () => {
    expect(detectParserMode('0.3.0-rc.4', true)).toEqual({ hostVersion: '0.3.0-rc.4', parserMode: 'exact' })
    expect(detectParserMode(undefined, false)).toEqual({ hostVersion: 'unknown', parserMode: 'fallback' })
  })

  it('restores agent-instructions and skill-catalog buckets from messages', () => {
    const buckets = extractContextBucketsFromMessages([
      { source: { kind: 'agent-instructions' }, text: 'a'.repeat(400) },
      { source: { kind: 'skill-catalog' }, text: 'b'.repeat(200) },
      { source: { kind: 'user' }, text: 'ignored' },
    ], 1000)
    expect(buckets.agentInstructions.tokens).toBe(100)
    expect(buckets.agentInstructions.share).toBeCloseTo(0.1)
    expect(buckets.skillCatalog.tokens).toBe(50)
    expect(buckets.skillCatalog.share).toBeCloseTo(0.05)
  })

  it('aligns Token/Cache hitRate with dsh-observe', () => {
    const stats = alignTokenCacheAccounting({ inputTokens: 100, outputTokens: 50, cacheReadTokens: 300, cacheWriteTokens: 0 })
    expect(stats.hitRate).toBeCloseTo(0.75)
  })
})
