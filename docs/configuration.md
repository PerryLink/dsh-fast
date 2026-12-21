# `dsh-fast` 完整配置参考

本页列出 `dsh-fast` 的全部 11 个配置项。主 [README.md](../README.md) 仅保留最常用的 7 项。

| 键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 插件诊断采样总开关 |
| `privacy.includeCwd` | `boolean` | `false` | 是否在持久化快照与报告中包含当前工作目录路径（默认关闭以保护本地路径隐私） |
| `sampling.snapshotIntervalMs` | `number` | `60000` | 后台异步采样并写入 `dsh_fast` 存储域的时间间隔（毫秒） |
| `sampling.maxHistorySamples` | `number` | `20` | 每个会话保留的最大历史快照条数（供 `/fast --history [n]` 检索） |
| `thresholds.systemPromptTokens` | `number` | `20000` | 系统提示词 token 告警阈值，超出时在建议段给出瘦身提示 |
| `thresholds.toolSchemaTokens` | `number` | `8000` | 工具 Schema 注入 token 告警阈值 |
| `thresholds.surfaceTokens` | `number` | `60000` | 单次请求可见上下文总 token 告警阈值 |
| `thresholds.cacheHitRateFloor` | `number` | `0.1` | LLM 缓存命中率下限（0–1），低于此值时提示排查提示词前缀抖动 |
| `thresholds.compactionCountWarn` | `number` | `10` | 会话累计 compaction 次数告警阈值 |
| `thresholds.compactionShadowTokens` | `number` | `40000` | 单次或累计 compaction 遮蔽（shadowed）token 告警阈值 |
| `spill.detectSpilledResults` | `boolean` | `true` | 是否启用工具大输出溢写（spill）启发式检测 |
