# dsh-fast

[![npm](https://img.shields.io/npm/v/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fast/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fast/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fast?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fast?ref=badge)

**三分钟看清一次会话慢在哪——延迟、上下文预算与缓存命中率，一屏读完。**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已验证 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 社区插件，与 DeepSeek 官方无关 · **简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**19,594**（2026-08-17 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-08-17:2026-12-21/dsh-fast)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![dsh-fast 在 DeepSeek Harness Web UI 中展开 fast_report 工具卡片的真实运行截图](docs/assets/dsh-fast-tool-card-2026-12-13.png)


### 装完后第一句试试

> 运行 `/fast` 或调用 `fast_report` 查看当前会话的加载耗时、compaction 次数、上下文体量与 LLM 缓存命中率。

## 简介

长会话变慢或 token 消耗飙升时，很难一眼判断瓶颈出在历史加载、超大工具输出溢写、频繁 compaction、臃肿的系统提示词，还是提示词前缀抖动导致的 LLM 缓存失效。`dsh-fast` 以 O(1) 方式只读折叠会话事件流，不注入瀑布流钩子、不发起外部网络请求，随时通过 `/fast` 与 `fast_report` 提供结构化性能体检报告与阈值驱动的优化建议。

## 快速上手

### 1. 安装插件

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. 查看当前会话性能报告

重启对应 profile 后，在任意会话中输入斜杠命令：

```text
/fast
```

或查看最近 5 次历史采样趋势：

```text
/fast --history 5
```

也可以直接让 Agent 调用 `fast_report` 工具，获取机器可读的 JSON 诊断结果。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **五段式性能体检报告**：单屏拆解会话加载（`open` / `restore` 耗时）、工具溢写启发式计数、compaction 统计（手动/自动次数与被遮蔽 shadowed tokens）、上下文体量与系统提示词构成、以及 LLM 缓存命中率（input / cache read / cache write / output / hit rate）。
- **阈值驱动的排查建议**：根据可配置的 system prompt、tool schema、可见上下文总 token、缓存命中率下限与 compaction 阈值，自动指出最值得优先瘦身的环节。
- **零热路径开销**：通过 `session/created`、`session/event`、`session/disposed` 进行 O(1) 内存折叠，并按 `60s` 异步定时器落盘至 `dsh_fast` 存储域，不阻塞模型请求与工具调用。
- **有界历史趋势对比**：每个会话默认保留最近 `20` 条快照，可通过 `/fast --history [n]` 快速回溯上下文膨胀与缓存命中率变化曲线。

## 工作原理

![dsh-fast 工作原理：只读监听会话事件流、异步写入 dsh_fast 存储域并向 /fast 与 fast_report 输出报告](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` 在会话创建与事件流转阶段以 O(1) 累加器记录加载耗时、compaction、spill 特征与 LLM usage 指标，不注册任何拦截或修改请求的中间件。
2. 后台定时器按 `sampling.snapshotIntervalMs`（默认 `60000 ms`）异步写入快照至本地 `dsh_fast` 存储域，并按 `sampling.maxHistorySamples`（默认 `20`）自动滚动截断。
3. 当用户执行 `/fast` 或模型调用 `fast_report` 时，插件实时汇总当前内存状态与历史快照，结合阈值规则输出诊断报告与优化建议。

## 命令、工具与界面

| 入口 | 类型 | 用途 |
|---|---|---|
| `/fast` | 斜杠命令 | 输出当前会话的五段式性能体检报告与阈值建议 |
| `/fast --history [n]` | 斜杠命令 | 列出当前会话最近 `n` 条持久化性能快照对比（默认显示已保存记录） |
| `fast_report` | 模型工具（无参） | 返回结构化 JSON 性能诊断报告，供 Agent 自检上下文与缓存状态 |

## 配置

下表列出最常用的 7 项核心配置；全部 11 项完整参数与默认值见 [docs/configuration.md](docs/configuration.md)。

| 键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 插件诊断采样总开关 |
| `privacy.includeCwd` | `boolean` | `false` | 是否在快照与报告中包含当前工作目录路径（默认关闭） |
| `sampling.snapshotIntervalMs` | `number` | `60000` | 后台异步写入 `dsh_fast` 存储域的时间间隔（毫秒） |
| `sampling.maxHistorySamples` | `number` | `20` | 每个会话保留的最大历史快照条数 |
| `thresholds.systemPromptTokens` | `number` | `20000` | 系统提示词 token 告警阈值 |
| `thresholds.surfaceTokens` | `number` | `60000` | 单次请求可见上下文总 token 告警阈值 |
| `spill.detectSpilledResults` | `boolean` | `true` | 是否启用工具大输出溢写（spill）启发式检测 |

## 安全边界、权限与已知限制

- **纯本地、零外网**：不声明网络权限，不向任何外部服务发送数据；`privacy.includeCwd` 默认为 `false`，避免在持久化快照中记录本机目录结构。详情见 [PRIVACY.md](PRIVACY.md) 与 [SECURITY.md](SECURITY.md)。
- **权限声明**：声明 `session:read`、`session:write`（持久化到 `dsh_fast` 存储域）与 `native-code:none`。
- **宿主拆分限制**：在当前宿主架构下，`skills` 与 `AGENTS.md` 均合并在系统提示词段内，报告中无法将二者单独拆分计量。
- **溢写检测性质**：`spill` 计数基于已文档化的启发式规则识别大体积工具返回，属于近似观测指标。
- **`/fast` 命令名冲突提示**：若客户端或宿主 `commandUi` 中已存在同名 `/fast` 快捷命令，可能出现命令补全竞争；此时可直接使用 `fast_report` 工具获取同等数据。

## 兼容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（兼容 `0.4.1-alpha.1` PTC 默认模式）。
- **Node.js**：`^24.22.3 || >=26.13.1`。
- **Cordis / Schemastery**：`@deepseek-ai/cordis ^4.3.0`、`@deepseek-ai/schemastery ^3.20.0`。
- **纯 JavaScript 实现**：无原生编译模块，支持 Linux、macOS 与 Windows。

## 扩展与进阶

- **调优上下文预算阈值**：针对大型代码库或重型工具集，可按需放宽 `thresholds.systemPromptTokens`、`thresholds.toolSchemaTokens` 与 `thresholds.surfaceTokens`，避免常规工作流误报。
- **自动化自检闭环**：在 Agent 工作流或自定义提示词中引导模型在长任务阶段性收尾时调用 `fast_report`，结合 `cacheHitRateFloor` 与 `compactionShadowTokens` 提前发现缓存抖动与上下文膨胀。

## FAQ

**`dsh-fast` 会拖慢模型响应或增加 token 消耗吗？**
不会。采样逻辑完全在异步事件监听与后台定时器中运行，不拦截模型热路径；仅当模型主动调用 `fast_report` 时才会返回一次工具结果。

**为什么报告里没有分别列出 `skills` 和 `AGENTS.md` 的 token 数？**
当前 DeepSeek Harness 宿主将二者统一装配进系统提示词段，插件侧无法在只读事件流中进一步切分，因此统一归入系统提示词体量展示。

**`dsh-fast` 和 `dsh-observe` 应该怎么选？**
二者定位互补：`dsh-fast` 面向单机会话内即时性能体检（零配置、零外网）；`dsh-observe` 面向团队级 OTLP / Langfuse 长期链路追踪与费用统计。两者可同时安装。

## 生态与互操作

- 搭配 **[dsh-observe](https://github.com/PerryLink/dsh-observe)**：本地用 `/fast` 定位单会话瓶颈，远端用 OTLP / Langfuse 追踪多会话长期趋势。
- 搭配 **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)**：当 `fast_report` 显示 `toolSchemaTokens` 过高时，可在 MCP 面板中按需关闭闲置 MCP 服务器以回收上下文预算。
- 完整 99 个 PerryLink DSH 插件清单见 [docs/family.md](docs/family.md)。

## 开发与许可证

```sh
pnpm install
pnpm run check
pnpm run build
```

变更记录见 [CHANGELOG.md](CHANGELOG.md)，第三方许可声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。本项目采用 [Apache-2.0](LICENSE) 许可证开源。

<!-- automd:footer -->
<!-- /automd:footer -->
