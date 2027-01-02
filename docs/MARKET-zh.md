# dsh-fast — 性能诊断

三分钟看清一次 DeepSeek Harness 会话慢在哪：单屏拆解会话加载耗时、大输出溢写（spill）、compaction 次数与被遮蔽 token、上下文注入占比与 LLM 缓存命中率。

## 安装

```sh
dsh plugin --profile <name> add dsh-fast
```

## 核心亮点

- **五段式性能体检报告**：通过 `/fast` 与 `fast_report` 一次看清加载耗时、spill 计数、compaction 统计、上下文体量与 LLM 缓存命中率。
- **阈值驱动的瘦身建议**：按可配置阈值指出系统提示词、工具 schema、可见上下文或缓存命中率中的首要瓶颈。
- **零热路径开销**：O(1) 异步折叠会话事件并按 `60s` 定时器写入本地 `dsh_fast` 存储域，保留最近 `20` 条历史快照供 `/fast --history [n]` 回溯。

## 安全与隐私边界

- **纯本地、零外网**：不声明网络权限、不发送任何遥测数据；`privacy.includeCwd` 默认关闭，不落盘本机目录路径。
- **只读事件观察**：仅声明 `session:read`、`session:write`（`dsh_fast` 存储域）与 `native-code:none`，不拦截或修改模型请求。
- **已知边界**：宿主合并 `skills` 与 `AGENTS.md` 到系统提示词段内，报告不拆分二者；`spill` 计数为启发式观测指标；若宿主已有同名 `/fast` 快捷命令，可直接调用 `fast_report`。

## 文档与合规

- 完整文档：[README.md](../README.md) · [English](../README-en.md)
- 全部配置项：[docs/configuration.md](configuration.md)
- 隐私与安全：[PRIVACY.md](../PRIVACY.md) · [SECURITY.md](../SECURITY.md) · [LICENSE](../LICENSE)
