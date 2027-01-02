# dsh-fast

[![npm](https://img.shields.io/npm/v/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fast/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fast/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fast?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fast?ref=badge)

**See where a session actually slowed down—latency, context budget, and cache hit rate on one screen.**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verified `v0.4.0-rc.1`) · Node `>=24.9.0 <25 || >=26.13.1` · Apache-2.0 · Community plugin, unaffiliated with DeepSeek · [简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **19,594** (2026-08-17 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-08-17:2026-12-21/dsh-fast); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Real DSH Web UI screenshot showing the expanded fast_report tool-result card](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## Overview

When a long session slows down or token spend spikes, it is rarely obvious whether the bottleneck is session restore time, spilled tool outputs, repeated compactions, an oversized system prompt, or prefix drift breaking LLM prompt caching. `dsh-fast` folds session events in O(1) time with zero waterfall hooks and zero outbound network calls, surfacing an on-demand diagnostic report via `/fast` and `fast_report` plus threshold-driven recommendations.

## Quick Start

### 1. Install the plugin

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. Inspect live session performance

After restarting the profile, run the slash command in any session:

```text
/fast
```

Or inspect the last 5 persisted snapshots:

```text
/fast --history 5
```

You can also ask the agent to call the `fast_report` tool for machine-readable JSON diagnostics.

## Core Capabilities

- **Five-Section Diagnostic Report**: Breaks down session load (`open` / `restore` latency), heuristic spill count, compaction totals (manual vs. automatic plus shadowed tokens), context volume & system prompt breakdown, and LLM cache hit rate (input, cache read, cache write, output, hit rate).
- **Threshold-Driven Suggestions**: Evaluates configurable budgets for system prompt tokens, tool schema tokens, surface tokens, cache hit rate floor, and compaction counts to highlight the highest-leverage fix.
- **Off the Model Hot Path**: Folds `session/created`, `session/event`, and `session/disposed` in O(1) memory and flushes snapshots on a `60s` async timer to `dsh_fast` without blocking turns or tool calls.
- **Bounded History Trend**: Retains up to `20` snapshots per session by default so `/fast --history [n]` can trace context growth and cache hit rate over time.

## How It Works

![dsh-fast architecture: read-only session event folding, async dsh_fast persistence, and /fast + fast_report rendering](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` maintains O(1) in-memory accumulators across `session/created`, `session/event`, and `session/disposed` without registering request-intercepting middleware.
2. A background timer persists bounded snapshots every `sampling.snapshotIntervalMs` (`60000 ms` default) to the local `dsh_fast` storage domain, trimming history to `sampling.maxHistorySamples` (`20` default).
3. Invoking `/fast` or `fast_report` combines the live accumulator with persisted history and evaluates configured thresholds to render the report and suggestions.

## Commands, Tools & UI

| Surface | Kind | Purpose |
|---|---|---|
| `/fast` | Slash command | Render the five-section diagnostic report and suggestions for the current session |
| `/fast --history [n]` | Slash command | Compare the most recent `n` persisted performance snapshots for the current session |
| `fast_report` | Model tool (no args) | Return structured JSON diagnostics so the agent can inspect its own context and cache health |

## Configuration

The table below lists the 7 most common settings. See [docs/configuration.md](docs/configuration.md) for all 11 keys and defaults.

| Key | Type | Default | Description |
|---|---|---|---|
| `enabled` | `boolean` | `true` | Master toggle for diagnostic sampling |
| `privacy.includeCwd` | `boolean` | `false` | Include current working directory in persisted snapshots and reports (off by default) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | Interval (ms) for async snapshot persistence to `dsh_fast` |
| `sampling.maxHistorySamples` | `number` | `20` | Maximum historical snapshots retained per session |
| `thresholds.systemPromptTokens` | `number` | `20000` | Warning threshold for system prompt token size |
| `thresholds.surfaceTokens` | `number` | `60000` | Warning threshold for visible per-request context tokens |
| `spill.detectSpilledResults` | `boolean` | `true` | Enable heuristic detection of oversized spilled tool results |

## Security Boundaries, Permissions & Known Limitations

- **Local-Only, Zero Network**: Declares no network permissions and sends nothing off-host. `privacy.includeCwd` defaults to `false` to avoid persisting local directory paths. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).
- **Declared Permissions**: Uses `session:read`, `session:write` (for the `dsh_fast` storage domain), and `native-code:none`.
- **Host Prompt Grouping**: On this host, `skills` and `AGENTS.md` are assembled together inside the system prompt and cannot be separated into distinct token buckets from read-only session events.
- **Heuristic Spill Detection**: Spilled result counts use a documented heuristic and serve as a directional indicator rather than an exact kernel counter.
- **`/fast` Command Name Caveat**: If your client's `commandUi` already registers a built-in `/fast` shortcut, autocomplete may collide; call the `fast_report` tool directly as a fallback.

## Compatibility

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`.
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`.
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.4 || ~3.20.0-alpha.3`.
- **Pure JavaScript**: Zero native addons; runs on Linux, macOS, and Windows.

## Extensions & Advanced Usage

- **Custom Context Budgets**: Raise `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens`, or `thresholds.surfaceTokens` for large monorepos or heavy MCP setups to reduce noisy warnings.
- **Agent Self-Checks**: Prompt long-running agents to invoke `fast_report` at milestone boundaries so low `cacheHitRateFloor` or high `compactionShadowTokens` are surfaced early.

## FAQ

**Does `dsh-fast` slow down responses or consume extra tokens?**
No. Event folding and snapshot persistence run asynchronously off the model hot path; tokens are only used if the model explicitly invokes `fast_report`.

**Why aren't `skills` and `AGENTS.md` broken out separately in the report?**
The current DeepSeek Harness host merges both into the system prompt before emitting read-only session events, so `dsh-fast` reports them together under system prompt volume.

**How does `dsh-fast` differ from `dsh-observe`?**
They complement each other: `dsh-fast` gives instant, local, zero-config diagnostics inside a live session, whereas `dsh-observe` exports long-term traces and metrics to OTLP and Langfuse backends.

## Ecosystem & Interoperability

- Pair with **[dsh-observe](https://github.com/PerryLink/dsh-observe)** to combine live local session diagnostics (`/fast`) with long-term OTLP/Langfuse fleet telemetry.
- Pair with **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)**: when `fast_report` flags high `toolSchemaTokens`, disable idle MCP servers in the panel to reclaim context budget.
- See [docs/family.md](docs/family.md) for the full 99-plugin PerryLink DSH catalog.

## Development & License

```sh
pnpm install
pnpm run check
pnpm run build
```

See [CHANGELOG.md](CHANGELOG.md) for release history and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party notices. Licensed under [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->
