# dsh-fast — 实拍截图分镜脚本（Screenshot Storyboard）

> 既有视觉资产核查：当前仓库 `docs/assets/` 已包含真实运行截图 `dsh-fast-tool-card-2026-12-13.png`、架构流程图 `dsh-fast-flow-v5-{light,dark}.svg` 及多语 Hero 图，均保留不动。以下为后续补充 3 张 1440x900 脱敏实拍图的标准分镜。

## Shot 1：主界面 `/fast` 五段式体检报告（1440x900）

- **场景**：在加载多个 MCP 工具与多轮对话的脱敏测试会话中运行 `/fast`。
- **画面焦点**：清晰呈现会话加载耗时、spill 计数、compaction 统计、上下文体量拆解与 LLM 缓存命中率，以及至少一条阈值驱动的优化建议。
- **脱敏要求**：关闭 `privacy.includeCwd`（保持默认 `false`），隐藏真实用户名、路径与内部项目名。

## Shot 2：`fast_report` 工具结果卡片展开态（1440x900）

- **场景**：Agent 主动调用 `fast_report` 工具并在 Web UI 中展开结构化 JSON 诊断结果卡片（对应既有 `dsh-fast-tool-card-2026-12-13.png` 的 0.4.x 升级复拍）。
- **画面焦点**：展示机器可读的 JSON 指标字段与零错误状态，突出只读、零热路径开销特性。

## Shot 3：`/fast --history 5` 历史快照趋势对比（1440x900）

- **场景**：在多轮对话并经历一次 compaction 后执行 `/fast --history 5`。
- **画面焦点**：展示最近 5 次持久化快照的上下文增长、shadowed tokens 与缓存命中率变化趋势。
