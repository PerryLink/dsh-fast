# dsh-fast

**三分鐘看清一次會話慢在哪——延遲、上下文預算與快取命中率，一屏讀完。**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已驗證 `0.4.1-alpha.1` PTC 預設模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 社群外掛，與 DeepSeek 官方無關 · [简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![dsh-fast 在 DeepSeek Harness Web UI 中展開 fast_report 工具卡片的真實截圖](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## 簡介

長會話變慢或 token 消耗飆升時，很難一眼判斷瓶頸出在歷史載入、超大工具輸出溢寫、頻繁 compaction、臃腫的系統提示詞，還是提示詞前綴抖動導致的 LLM 快取失效。`dsh-fast` 以 O(1) 方式唯讀折疊會話事件流，不注入瀑布流鉤子、不發起外部網路請求，隨時透過 `/fast` 與 `fast_report` 提供結構化效能體檢報告與閾值驅動的最佳化建議。

## 快速上手

### 1. 安裝外掛

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. 查看目前會話效能報告

重啟對應 profile 後，在任意會話中輸入斜線命令：

```text
/fast
```

或查看最近 5 次歷史取樣趨勢：

```text
/fast --history 5
```

也可以直接讓 Agent 呼叫 `fast_report` 工具，取得機器可讀的 JSON 診斷結果。

## 核心能力

- **五段式效能體檢報告**：單屏拆解會話載入（`open` / `restore` 耗時）、工具溢寫啟發式計數、compaction 統計（手動/自動次數與被遮蔽 shadowed tokens）、上下文體量與系統提示詞構成，以及 LLM 快取命中率（input / cache read / cache write / output / hit rate）。
- **閾值驅動的排查建議**：依據可設定的 system prompt、tool schema、可見上下文總 token、快取命中率下限與 compaction 閾值，自動指出最值得優先瘦身的環節。
- **零熱路徑開銷**：透過 `session/created`、`session/event`、`session/disposed` 進行 O(1) 記憶體折疊，並按 `60s` 非同步計時器寫入 `dsh_fast` 儲存域，不阻塞模型請求與工具呼叫。
- **有界歷史趨勢對比**：每個會話預設保留最近 `20` 筆快照，可透過 `/fast --history [n]` 快速回溯上下文膨脹與快取命中率變化曲線。

## 工作原理

![dsh-fast 工作原理：唯讀監聽會話事件流、非同步寫入 dsh_fast 儲存域並向 /fast 與 fast_report 輸出報告](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` 在會話建立與事件流轉階段以 O(1) 累加器記錄載入耗時、compaction、spill 特徵與 LLM usage 指標，不註冊任何攔截或修改請求的中介軟體。
2. 背景計時器按 `sampling.snapshotIntervalMs`（預設 `60000 ms`）非同步寫入快照至本機 `dsh_fast` 儲存域，並按 `sampling.maxHistorySamples`（預設 `20`）自動滾動截斷。
3. 當使用者執行 `/fast` 或模型呼叫 `fast_report` 時，外掛即時彙總目前記憶體狀態與歷史快照，結合閾值規則輸出診斷報告與最佳化建議。

## 命令、工具與介面

| 入口 | 類型 | 用途 |
|---|---|---|
| `/fast` | 斜線命令 | 輸出目前會話的五段式效能體檢報告與閾值建議 |
| `/fast --history [n]` | 斜線命令 | 列出目前會話最近 `n` 筆持久化效能快照對比 |
| `fast_report` | 模型工具（無參數） | 回傳結構化 JSON 效能診斷報告，供 Agent 自檢上下文與快取狀態 |

## 設定

下表列出最常用的 7 項核心設定；全部 11 項完整參數與預設值見 [docs/configuration.md](docs/configuration.md)。

| 鍵 | 類型 | 預設值 | 說明 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 外掛診斷取樣總開關 |
| `privacy.includeCwd` | `boolean` | `false` | 是否在快照與報告中包含目前工作目錄路徑（預設關閉） |
| `sampling.snapshotIntervalMs` | `number` | `60000` | 背景非同步寫入 `dsh_fast` 儲存域的時間間隔（毫秒） |
| `sampling.maxHistorySamples` | `number` | `20` | 每個會話保留的最大歷史快照筆數 |
| `thresholds.systemPromptTokens` | `number` | `20000` | 系統提示詞 token 告警閾值 |
| `thresholds.surfaceTokens` | `number` | `60000` | 單次請求可見上下文總 token 告警閾值 |
| `spill.detectSpilledResults` | `boolean` | `true` | 是否啟用工具大輸出溢寫（spill）啟發式偵測 |

## 安全邊界、權限與已知限制

- **純本機、零外網**：不宣告網路權限，不向任何外部服務傳送資料；`privacy.includeCwd` 預設為 `false`，避免在持久化快照中記錄本機目錄結構。詳情見 [PRIVACY.md](PRIVACY.md) 與 [SECURITY.md](SECURITY.md)。
- **權限宣告**：宣告 `session:read`、`session:write`（持久化至 `dsh_fast` 儲存域）與 `native-code:none`。
- **宿主拆分限制**：在目前宿主架構下，`skills` 與 `AGENTS.md` 均合併於系統提示詞段內，報告中無法將兩者單獨拆分計量。
- **溢寫偵測性質**：`spill` 計數基於文件化的啟發式規則識別大體積工具回傳，屬於近似觀測指標。
- **`/fast` 命令名衝突提示**：若用戶端或宿主 `commandUi` 已存在同名 `/fast` 快捷命令，可能出現補全競爭；此時可直接使用 `fast_report` 工具取得同等資料。

## 相容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（相容 `0.4.1-alpha.1` PTC 預設模式）。
- **Node.js**：`^24.22.3 || >=26.13.1`。
- **Cordis / Schemastery**：`@deepseek-ai/cordis ^4.3.0`、`@deepseek-ai/schemastery ^3.20.0`。
- **純 JavaScript 實作**：無原生編譯模組，支援 Linux、macOS 與 Windows。

## 擴充與進階

- **調整上下文預算閾值**：針對大型程式碼庫或重型工具集，可按需放寬 `thresholds.systemPromptTokens`、`thresholds.toolSchemaTokens` 與 `thresholds.surfaceTokens`，避免常規流程誤報。
- **自動化自檢閉環**：在 Agent 工作流中引導模型於長任務階段性收尾時呼叫 `fast_report`，結合 `cacheHitRateFloor` 與 `compactionShadowTokens` 提前發現快取抖動與上下文膨脹。

## FAQ

**`dsh-fast` 會拖慢模型回應或增加 token 消耗嗎？**
不會。取樣邏輯完全在非同步事件監聽與背景計時器中執行，不攔截模型熱路徑；僅在模型主動呼叫 `fast_report` 時才會回傳一次工具結果。

**為什麼報告裡沒有分別列出 `skills` 和 `AGENTS.md` 的 token 數？**
目前 DeepSeek Harness 宿主將兩者統一裝配進系統提示詞段，外掛側無法在唯讀事件流中進一步切分，因此統一歸入系統提示詞體量顯示。

**`dsh-fast` 和 `dsh-observe` 該怎麼選？**
兩者定位互補：`dsh-fast` 面向單機會話內即時效能體檢（零設定、零外網）；`dsh-observe` 面向團隊級 OTLP / Langfuse 長期鏈路追蹤與費用統計，可同時安裝。

## 生態與互操作

- 搭配 **dsh-observe**：本機用 `/fast` 定位單會話瓶頸，遠端用 OTLP / Langfuse 追蹤多會話長期趨勢。
- 搭配 **dsh-mcp-panel**：當 `fast_report` 顯示 `toolSchemaTokens` 過高時，可在 MCP 面板中按需停用閒置 MCP 伺服器以回收上下文預算。
- 完整 PerryLink DSH 外掛家族目錄見 [docs/family.md](docs/family.md)。

## 開發與授權

```sh
pnpm install
pnpm run check
pnpm run build
```

變更紀錄見 [CHANGELOG.md](CHANGELOG.md)，第三方授權聲明見 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。本專案採用 [Apache-2.0](LICENSE) 授權條款開源。
