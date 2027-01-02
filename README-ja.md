# dsh-fast

**セッションが遅くなった原因を 1 画面で把握 — レイテンシ、コンテキスト予算、LLM キャッシュヒット率を即座に診断。**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 既定モード検証済み） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · コミュニティプラグイン（DeepSeek 公式とは無関係） · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![DeepSeek Harness Web UI 上で fast_report ツールカードを展開した実機スクリーンショット](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## 概要

長いセッションが重くなったりトークン消費が急増したりしたとき、ボトルネックが履歴ロード、大規模ツール出力のスピル、頻繁な compaction、肥大化したシステムプロンプト、あるいはプロンプト先頭変動によるキャッシュ失効のどこにあるかは一目で分かりません。`dsh-fast` はモデル実行経路に介入せず、外部通信も行わずにセッションイベントを O(1) で読み取り専用集計し、`/fast` と `fast_report` から構造化診断レポートとしきい値ベースの改善提案を返します。

## クイックスタート

### 1. プラグインをインストール

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. 現在のセッション性能を確認

プロファイル再起動後、任意のセッションでスラッシュコマンドを実行します：

```text
/fast
```

直近 5 件のスナップショット推移を比較する場合：

```text
/fast --history 5
```

エージェントから `fast_report` ツールを呼び出し、機械可読な JSON 診断結果を取得することもできます。

## 主な機能

- **5 セクション診断レポート**：セッション読込時間（`open` / `restore`）、ツール出力スピルのヒューリスティック件数、compaction 回数（手動/自動および shadowed tokens）、コンテキスト容量とシステムプロンプト構成、LLM キャッシュヒット率を 1 画面に整理します。
- **しきい値ベースの改善提案**：システムプロンプト、ツールスキーマ、可視コンテキスト総トークン、キャッシュヒット率下限、compaction 回数のしきい値から優先度の高い改善点を自動提示します。
- **ホットパス負荷ゼロ**：`session/created`・`session/event`・`session/disposed` を O(1) メモリで畳み込み、`60s` ごとの非同期タイマーで `dsh_fast` ストレージ領域へ永続化します。
- **有界な履歴トレンド**：既定でセッションごとに直近 `20` 件のスナップショットを保持し、`/fast --history [n]` でコンテキスト肥大やキャッシュ率低下を追跡できます。

## 仕組み

![dsh-fast の動作フロー：読み取り専用イベント集計、非同期 dsh_fast 永続化、/fast および fast_report 出力](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` はリクエスト改変ミドルウェアを登録せず、O(1) アキュムレータでロード時間・compaction・spill・LLM 使用量を集計します。
2. バックグラウンドタイマーが `sampling.snapshotIntervalMs`（既定 `60000 ms`）ごとにローカル `dsh_fast` 領域へスナップショットを保存し、`sampling.maxHistorySamples`（既定 `20`）で上限管理します。
3. `/fast` または `fast_report` 呼び出し時にライブ状態と履歴を統合し、しきい値ルールに基づくレポートと推奨アクションを生成します。

## コマンド・ツール・UI

| 項目 | 種別 | 用途 |
|---|---|---|
| `/fast` | スラッシュコマンド | 現セッションの 5 セクション性能診断レポートと改善提案を表示 |
| `/fast --history [n]` | スラッシュコマンド | 現セッションの直近 `n` 件の永続化スナップショットを比較表示 |
| `fast_report` | モデルツール（引数なし） | エージェント自己診断用の構造化 JSON レポートを返却 |

## 設定

代表的な 7 項目を示します。全 11 項目の詳細は [docs/configuration.md](docs/configuration.md) を参照してください。

| キー | 型 | 既定値 | 説明 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 診断サンプリングのマスタースイッチ |
| `privacy.includeCwd` | `boolean` | `false` | スナップショットとレポートに作業ディレクトリパスを含めるか（既定オフ） |
| `sampling.snapshotIntervalMs` | `number` | `60000` | `dsh_fast` ストレージ領域への非同期保存間隔（ミリ秒） |
| `sampling.maxHistorySamples` | `number` | `20` | セッションごとに保持する履歴スナップショットの最大件数 |
| `thresholds.systemPromptTokens` | `number` | `20000` | システムプロンプトのトークン警告しきい値 |
| `thresholds.surfaceTokens` | `number` | `60000` | 1 リクエストあたりの可視コンテキスト総トークン警告しきい値 |
| `spill.detectSpilledResults` | `boolean` | `true` | 大規模ツール出力スピルのヒューリスティック検出を有効化 |

## セキュリティ境界・権限・既知の制限

- **完全ローカル・外部通信なし**：ネットワーク権限を宣言せず、外部送信を行いません。`privacy.includeCwd` の既定値は `false` です。詳細は [PRIVACY.md](PRIVACY.md) および [SECURITY.md](SECURITY.md) を参照してください。
- **宣言権限**：`session:read`、`session:write`（`dsh_fast` 領域への保存用）、`native-code:none`。
- **ホスト側プロンプト統合**：現行ホストでは `skills` と `AGENTS.md` がシステムプロンプトへ統合されるため、読み取り専用イベントから個別分離できません。
- **スピル検出の性質**：`spill` 件数は文書化されたヒューリスティックに基づく参考指標です。
- **`/fast` 名の競合注意**：クライアント側 `commandUi` に同名の `/fast` がある場合は補完が競合する可能性があります。その場合は `fast_report` ツールを直接利用してください。

## 互換性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 既定モード対応）。
- **Node.js**：`^24.22.3 || >=26.13.1`。
- **Cordis / Schemastery**：`@deepseek-ai/cordis ^4.3.0`、`@deepseek-ai/schemastery ^3.20.0`。
- **純粋 JavaScript**：ネイティブバイナリ不要。Linux・macOS・Windows で動作します。

## 拡張と応用

- **コンテキスト予算の調整**：大規模リポジトリや多数の MCP ツールを使う環境では、`thresholds.systemPromptTokens`・`thresholds.toolSchemaTokens`・`thresholds.surfaceTokens` を調整して誤検知を抑えられます。
- **エージェントの定期自己点検**：長時間タスクの節目に `fast_report` を実行するよう促すことで、`cacheHitRateFloor` 低下や `compactionShadowTokens` 増加を早期検知できます。

## FAQ

**`dsh-fast` は応答を遅くしたりトークンを増やしたりしますか？**
いいえ。集計と保存はモデル実行経路外の非同期処理で行われます。トークン消費が発生するのはモデルが明示的に `fast_report` を呼び出した場合のみです。

**なぜ `skills` と `AGENTS.md` のトークン数が別々に表示されないのですか？**
現行の DeepSeek Harness ホストが両者をシステムプロンプトへ結合してからイベントを発行するため、読み取り専用プラグインでは統合値として計測します。

**`dsh-fast` と `dsh-observe` の使い分けは？**
両者は補完関係です。`dsh-fast` はローカル単一セッションの即時診断（設定不要・外部通信なし）、`dsh-observe` は OTLP / Langfuse 向けの長期トレース・コスト観測に向いており併用可能です。

## エコシステムと連携

- **dsh-observe** との併用：ローカルの即時ボトルネック特定は `/fast`、複数セッションの長期分析は OTLP / Langfuse で補完します。
- **dsh-mcp-panel** との併用：`fast_report` で `toolSchemaTokens` 過多が示された場合、未使用 MCP サーバーを無効化して予算を回収できます。
- PerryLink DSH プラグイン一覧は [docs/family.md](docs/family.md) を参照してください。

## 開発とライセンス

```sh
pnpm install
pnpm run check
pnpm run build
```

変更履歴は [CHANGELOG.md](CHANGELOG.md)、サードパーティ通知は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。ライセンスは [Apache-2.0](LICENSE) です。
