# dsh-fast

[![npm](https://img.shields.io/npm/v/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fast/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fast/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fast?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fast?ref=badge)

**Veja onde uma sessão realmente ficou lenta — latência, orçamento de contexto e taxa de acerto de cache em uma única tela.**
*Diagnóstico de desempenho somente leitura para o DeepSeek Harness: tempo de carregamento da sessão, acertos de spill, contagens de compactação, fatia de tokens de injeção de contexto e taxa de acerto de cache LLM via `/fast` e `fast_report`, persistidos em `dsh_fast` com amostragem assíncrona fora do caminho do modelo.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `>=24.9.0 <25 || >=26.13.1` · Apache-2.0 · Plugin comunitário, sem afiliação com a DeepSeek · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **19,594** (2026-08-17 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-17:2026-12-21/dsh-fast); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Real DSH Web UI screenshot showing the expanded fast_report tool-result card](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## Visão geral

Quando uma sessão longa fica lenta ou o gasto de tokens dispara, raramente fica óbvio se o gargalo está no tempo de restauração da sessão, em saídas de ferramentas despejadas (spill), em compactações repetidas, em um prompt de sistema inflado ou em deriva de prefixo quebrando o cache de prompts do LLM. O `dsh-fast` dobra eventos de sessão em tempo O(1), sem hooks em cascata e sem chamadas de rede de saída, exibindo um relatório de diagnóstico sob demanda via `/fast` e `fast_report` além de recomendações orientadas por limites.

## Início rápido

### 1. Instale o plugin

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. Inspecione o desempenho da sessão ao vivo

Após reiniciar o perfil, execute o comando slash em qualquer sessão:

```text
/fast
```

Ou inspecione os últimos 5 snapshots persistidos:

```text
/fast --history 5
```

Você também pode pedir ao agente para chamar a ferramenta `fast_report` e obter diagnósticos JSON legíveis por máquina.

## Capacidades principais

- **Relatório de diagnóstico em cinco seções**: Detalha o carregamento da sessão (latência `open` / `restore`), contagem heurística de spill, totais de compactação (manual vs. automática mais tokens sombreados), volume de contexto e detalhamento do prompt do sistema, e taxa de acerto de cache LLM (entrada, leitura de cache, escrita de cache, saída, taxa de acerto).
- **Sugestões orientadas por limites**: Avalia orçamentos configuráveis para tokens do prompt do sistema, tokens de esquema de ferramentas, tokens visíveis, piso da taxa de acerto de cache e contagens de compactação para destacar a correção de maior impacto.
- **Fora do caminho crítico do modelo**: Processa `session/created`, `session/event` e `session/disposed` em memória O(1) e grava snapshots em um temporizador assíncrono de `60s` em `dsh_fast` sem bloquear turnos ou chamadas de ferramentas.
- **Tendência histórica limitada**: Mantém até `20` snapshots por sessão por padrão para que `/fast --history [n]` acompanhe o crescimento do contexto e a taxa de acerto de cache ao longo do tempo.

## Como funciona

![dsh-fast architecture: read-only session event folding, async dsh_fast persistence, and /fast + fast_report rendering](docs/assets/dsh-fast-flow-v5-light.svg)

1. O `dsh-fast` mantém acumuladores em memória O(1) em `session/created`, `session/event` e `session/disposed` sem registrar middleware interceptador de requisições.
2. Um temporizador em segundo plano persiste snapshots limitados a cada `sampling.snapshotIntervalMs` (`60000 ms` padrão) no domínio de armazenamento local `dsh_fast`, mantendo o histórico em até `sampling.maxHistorySamples` (`20` padrão).
3. Chamar `/fast` ou `fast_report` combina o acumulador ao vivo com o histórico persistido e avalia os limites configurados para renderizar o relatório e as sugestões.

## Comandos, ferramentas e interface

| Superfície | Tipo | Finalidade |
|---|---|---|
| `/fast` | Comando slash | Renderizar o relatório de diagnóstico em cinco seções e sugestões para a sessão atual |
| `/fast --history [n]` | Comando slash | Comparar os `n` snapshots de desempenho persistidos mais recentes da sessão atual |
| `fast_report` | Ferramenta de modelo (sem argumentos) | Retornar diagnósticos JSON estruturados para o agente inspecionar seu próprio contexto e saúde do cache |

## Configuração

A tabela abaixo lista as 7 configurações mais comuns. Consulte [docs/configuration.md](docs/configuration.md) para todas as 11 chaves e padrões.

| Chave | Tipo | Padrão | Descrição |
|---|---|---|---|
| `enabled` | `boolean` | `true` | Chave principal para amostragem de diagnóstico |
| `privacy.includeCwd` | `boolean` | `false` | Incluir diretório de trabalho atual em snapshots e relatórios persistidos (desativado por padrão) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | Intervalo (ms) para persistência assíncrona de snapshots em `dsh_fast` |
| `sampling.maxHistorySamples` | `number` | `20` | Máximo de snapshots históricos retidos por sessão |
| `thresholds.systemPromptTokens` | `number` | `20000` | Limite de aviso para tamanho em tokens do prompt do sistema |
| `thresholds.surfaceTokens` | `number` | `60000` | Limite de aviso para tokens visíveis de contexto por requisição |
| `spill.detectSpilledResults` | `boolean` | `true` | Habilitar detecção heurística de resultados de ferramentas despejados por excesso de tamanho |

## Limites de segurança, permissões e limitações conhecidas

- **Apenas local, zero rede**: Não declara permissões de rede e não envia nada fora do host. `privacy.includeCwd` é `false` por padrão para evitar persistir caminhos locais. Consulte [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).
- **Permissões declaradas**: Usa `session:read`, `session:write` (para o domínio de armazenamento `dsh_fast`) e `native-code:none`.
- **Agrupamento de prompt do host**: Neste host, `skills` e `AGENTS.md` são montados juntos no prompt do sistema e não podem ser separados em baldes distintos de tokens a partir de eventos de sessão somente leitura.
- **Detecção heurística de spill**: Contagens de resultados despejados usam heurística documentada e servem como indicador direcional, não como contador exato do núcleo.
- **Ressalva sobre o nome do comando `/fast`**: Se o `commandUi` do seu cliente já registra um atalho interno `/fast`, o autocompletar pode colidir; chame a ferramenta `fast_report` diretamente como alternativa.

## Compatibilidade

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`.
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`.
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.4 || ~3.20.0-alpha.3`.
- **JavaScript puro**: Zero addons nativos; executa em Linux, macOS e Windows.

## Extensões e uso avançado

- **Orçamentos de contexto personalizados**: Aumente `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens` ou `thresholds.surfaceTokens` para monorepos grandes ou setups MCP pesados para reduzir avisos ruidosos.
- **Autoverificações do agente**: Instrua agentes de longa duração a chamar `fast_report` em marcos para identificar cedo `cacheHitRateFloor` baixo ou `compactionShadowTokens` alto.

## Perguntas frequentes

**O `dsh-fast` deixa as respostas mais lentas ou consome tokens extras?**
Não. A agregação de eventos e a persistência de snapshots rodam de forma assíncrona fora do caminho crítico do modelo; tokens só são gastos se o modelo chamar `fast_report` explicitamente.

**Por que `skills` e `AGENTS.md` não aparecem separados no relatório?**
O host atual do DeepSeek Harness mescla ambos no prompt do sistema antes de emitir eventos de sessão somente leitura, portanto o `dsh-fast` os relata juntos no volume do prompt do sistema.

**Como o `dsh-fast` difere do `dsh-observe`?**
Eles se complementam: o `dsh-fast` entrega diagnóstico local instantâneo sem configuração dentro de uma sessão ativa, enquanto o `dsh-observe` exporta rastreamentos e métricas de longo prazo para backends OTLP e Langfuse.

## Ecossistema e interoperabilidade

- Combine com **[dsh-observe](https://github.com/PerryLink/dsh-observe)** para unir diagnósticos locais ao vivo (`/fast`) com telemetria de frota OTLP/Langfuse de longo prazo.
- Combine com **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)**: quando `fast_report` apontar `toolSchemaTokens` altos, desative servidores MCP ociosos no painel para recuperar orçamento de contexto.
- Veja [docs/family.md](docs/family.md) para o catálogo completo de 99 plugins PerryLink DSH.

## Desenvolvimento e licença

```sh
pnpm install
pnpm run check
pnpm run build
```

Consulte [CHANGELOG.md](CHANGELOG.md) para histórico de versões e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para avisos de terceiros. Licenciado sob [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->
