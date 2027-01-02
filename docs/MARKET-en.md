# dsh-fast — Performance Diagnostics

See where a DeepSeek Harness session actually slowed down on one screen: session load latency, heuristic tool-output spills, compaction counts and shadowed tokens, context-injection volume, and LLM prompt cache hit rate.

## Install

```sh
dsh plugin --profile <name> add dsh-fast
```

## Highlights

- **Five-Section Diagnostic Report**: Run `/fast` or `fast_report` to inspect session open/restore latency, spill hits, manual/auto compactions, context budget, and LLM cache hit rate.
- **Threshold-Driven Suggestions**: Evaluates configurable budgets for system prompt, tool schemas, visible surface tokens, cache hit rate floor, and compactions.
- **Off the Model Hot Path**: O(1) read-only event folding with a `60s` async snapshot timer into `dsh_fast` (retaining `20` snapshots by default for `/fast --history [n]`).

## Security & Privacy Boundaries

- **Local-Only, Zero Network**: Declares no network permissions and sends nothing off-host; `privacy.includeCwd` defaults to `false`.
- **Read-Only Observation**: Declares `session:read`, `session:write` (for the `dsh_fast` storage domain), and `native-code:none`, with no request-intercepting middleware.
- **Known Limitations**: The host merges `skills` and `AGENTS.md` inside the system prompt so they are measured together; spill counts are heuristic; if `/fast` collides with a built-in command shortcut, invoke `fast_report` directly.

## Documentation

- Full README: [README-en.md](../README-en.md) · [简体中文](../README.md)
- All configuration keys: [docs/configuration.md](configuration.md)
- Privacy & Security: [PRIVACY.md](../PRIVACY.md) · [SECURITY.md](../SECURITY.md) · [LICENSE](../LICENSE)
