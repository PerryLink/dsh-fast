# dsh-fast

**세션이 느려진 원인을 한 화면에서 파악 — 지연 시간, 컨텍스트 예산, LLM 캐시 적중률을 즉시 진단합니다.**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC 기본 모드 검증) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 커뮤니티 플러그인(DeepSeek 공식 무관) · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![DeepSeek Harness Web UI에서 fast_report 도구 카드를 펼친 실제 스크린샷](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## 개요

긴 세션이 느려지거나 토큰 사용량이 급증할 때 원인이 기록 로드, 대형 도구 출력 스필(spill), 잦은 compaction, 비대한 시스템 프롬프트, 또는 접두사 변동으로 인한 LLM 캐시 미스인지 한눈에 파악하기 어렵습니다. `dsh-fast`는 모델 핫패스를 가로채지 않고 외부 통신 없이 O(1) 읽기 전용으로 세션 이벤트를 집계하여 `/fast`와 `fast_report`로 구조화된 진단 보고서와 임계값 기반 개선 제안을 제공합니다.

## 빠른 시작

### 1. 플러그인 설치

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. 현재 세션 성능 보고서 확인

프로필 재시작 후 임의의 세션에서 슬래시 명령을 입력합니다:

```text
/fast
```

최근 5개 저장 스냅샷 추이를 비교하려면:

```text
/fast --history 5
```

에이전트가 `fast_report` 도구를 호출해 기계 판독 가능한 JSON 진단 결과를 받아볼 수도 있습니다.

## 핵심 기능

- **5단계 성능 진단 보고서**: 세션 로드 시간(`open` / `restore`), 도구 출력 스필 휴리스틱 횟수, compaction 통계(수동/자동 횟수 및 shadowed tokens), 컨텍스트 규모와 시스템 프롬프트 비중, LLM 캐시 적중률을 한 화면에 정리합니다.
- **임계값 기반 최적화 제안**: 시스템 프롬프트, 도구 스키마, 가시 컨텍스트 총 토큰, 캐시 적중률 하한, compaction 임계값을 평가해 가장 효과가 큰 개선 지점을 짚어줍니다.
- **핫패스 오버헤드 제로**: `session/created`, `session/event`, `session/disposed`를 O(1) 메모리로 집계하고 `60s` 비동기 타이머로 `dsh_fast` 저장 도메인에 기록합니다.
- **제한된 이력 추이 비교**: 세션당 기본 `20`개 스냅샷을 유지해 `/fast --history [n]`으로 컨텍스트 팽창과 캐시 적중률 변화를 추적합니다.

## 동작 원리

![dsh-fast 동작 흐름: 읽기 전용 이벤트 집계, 비동기 dsh_fast 저장, /fast 및 fast_report 출력](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast`는 요청을 가로채거나 수정하는 미들웨어 없이 O(1) 누산기로 로드 지연, compaction, spill, LLM usage를 기록합니다.
2. 백그라운드 타이머가 `sampling.snapshotIntervalMs`(기본 `60000 ms`)마다 로컬 `dsh_fast` 도메인에 스냅샷을 저장하고 `sampling.maxHistorySamples`(기본 `20`)로 개수를 제한합니다.
3. `/fast` 또는 `fast_report` 실행 시 실시간 상태와 저장 이력을 합산해 임계값 규칙에 따른 보고서와 제안을 출력합니다.

## 명령어, 도구 및 UI

| 항목 | 유형 | 용도 |
|---|---|---|
| `/fast` | 슬래시 명령 | 현재 세션의 5단계 성능 진단 보고서와 임계값 제안 출력 |
| `/fast --history [n]` | 슬래시 명령 | 현재 세션의 최근 `n`개 영구 스냅샷 추이 비교 |
| `fast_report` | 모델 도구(인수 없음) | 에이전트 자가 점검용 구조화 JSON 진단 보고서 반환 |

## 설정

가장 자주 쓰는 7개 핵심 설정입니다. 전체 11개 항목과 기본값은 [docs/configuration.md](docs/configuration.md)를 참고하세요.

| 키 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| `enabled` | `boolean` | `true` | 진단 샘플링 전체 활성화 스위치 |
| `privacy.includeCwd` | `boolean` | `false` | 스냅샷과 보고서에 현재 작업 디렉터리 경로 포함 여부(기본 꺼짐) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | `dsh_fast` 저장 도메인 비동기 기록 주기(ms) |
| `sampling.maxHistorySamples` | `number` | `20` | 세션당 유지할 최대 이력 스냅샷 수 |
| `thresholds.systemPromptTokens` | `number` | `20000` | 시스템 프롬프트 토큰 경고 임계값 |
| `thresholds.surfaceTokens` | `number` | `60000` | 단일 요청 가시 컨텍스트 총 토큰 경고 임계값 |
| `spill.detectSpilledResults` | `boolean` | `true` | 대용량 도구 출력 스필 휴리스틱 감지 활성화 |

## 보안 경계, 권한 및 알려진 제한

- **완전 로컬, 외부 네트워크 없음**: 네트워크 권한을 선언하지 않으며 외부로 데이터를 전송하지 않습니다. `privacy.includeCwd` 기본값은 `false`입니다. 자세한 내용은 [PRIVACY.md](PRIVACY.md) 및 [SECURITY.md](SECURITY.md)를 참조하세요.
- **선언 권한**: `session:read`, `session:write`(`dsh_fast` 저장 도메인용), `native-code:none`.
- **호스트 프롬프트 병합 제한**: 현재 호스트는 `skills`와 `AGENTS.md`를 시스템 프롬프트 구간에 함께 조립하므로 읽기 전용 이벤트에서 개별 분리할 수 없습니다.
- **스필 감지 성격**: `spill` 횟수는 문서화된 휴리스틱 기반 근사 지표입니다.
- **`/fast` 명령 충돌 안내**: 클라이언트 `commandUi`에 동일 이름의 `/fast` 단축 명령이 이미 있으면 자동완성이 겹칠 수 있으며, 이 경우 `fast_report` 도구를 직접 호출할 수 있습니다.

## 호환성

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC 기본 모드 지원).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.3.0`, `@deepseek-ai/schemastery ^3.20.0`.
- **순수 JavaScript**: 네이티브 모듈 없이 Linux, macOS, Windows에서 동작합니다.

## 확장 및 고급 활용

- **컨텍스트 예산 임계값 조정**: 대형 모노레포나 MCP 도구가 많은 환경에서는 `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens`, `thresholds.surfaceTokens`를 높여 불필요한 경고를 줄일 수 있습니다.
- **에이전트 자가 점검 루프**: 긴 작업 단계마다 모델이 `fast_report`를 호출하도록 유도하면 `cacheHitRateFloor` 하락과 `compactionShadowTokens` 증가를 조기에 발견할 수 있습니다.

## FAQ

**`dsh-fast`가 모델 응답을 느리게 하거나 토큰을 추가로 쓰나요?**
아니요. 이벤트 집계와 스냅샷 저장은 모델 핫패스 밖에서 비동기로 동작하며, 모델이 명시적으로 `fast_report`를 호출할 때만 도구 결과가 반환됩니다.

**왜 보고서에 `skills`와 `AGENTS.md`의 토큰 수가 따로 나오지 않나요?**
현재 DeepSeek Harness 호스트가 두 항목을 시스템 프롬프트에 합쳐서 처리하므로 읽기 전용 이벤트 스트림에서는 시스템 프롬프트 총량으로 함께 표시됩니다.

**`dsh-fast`와 `dsh-observe` 중 무엇을 써야 하나요?**
서로 보완 관계입니다. `dsh-fast`는 로컬 단일 세션의 즉석 진단(설정 불필요, 무통신)에, `dsh-observe`는 팀 단위 OTLP / Langfuse 장기 추적과 비용 집계에 적합하며 함께 설치할 수 있습니다.

## 생태계 및 상호 운용

- **dsh-observe**와 함께 사용: 로컬 병목은 `/fast`로 즉시 확인하고 다중 세션 장기 추세는 OTLP / Langfuse로 추적합니다.
- **dsh-mcp-panel**과 함께 사용: `fast_report`에서 `toolSchemaTokens`가 높게 나오면 유휴 MCP 서버를 비활성화해 컨텍스트 예산을 회수할 수 있습니다.
- 전체 PerryLink DSH 플러그인 목록은 [docs/family.md](docs/family.md)를 확인하세요.

## 개발 및 라이선스

```sh
pnpm install
pnpm run check
pnpm run build
```

변경 이력은 [CHANGELOG.md](CHANGELOG.md), 서드파티 고지는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참고하세요. 본 프로젝트는 [Apache-2.0](LICENSE) 라이선스를 따릅니다.
