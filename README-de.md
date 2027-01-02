# dsh-fast

**Auf einen Blick sehen, wo eine Sitzung langsam wird – Latenz, Kontextbudget und LLM-Cache-Trefferquote in einer Ansicht.**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verifiziert `0.4.1-alpha.1` PTC-Standardmodus) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Community-Plugin, unabhängig von DeepSeek · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)
<!-- /automd:compat -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Echter Screenshot der DeepSeek Harness Web UI mit geöffneter fast_report-Toolkarte](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## Überblick

Wenn eine lange Sitzung träge wird oder der Token-Verbrauch sprunghaft steigt, ist selten sofort klar, ob das Laden der Historie, übergroße Tool-Ausgaben (Spills), häufige Compactions, ein zu großer System-Prompt oder Präfix-Drift im LLM-Cache die Ursache sind. `dsh-fast` aggregiert Sitzungsereignisse lesend in O(1) ohne Hooks im Hot Path und ohne Netzwerkzugriffe und liefert über `/fast` sowie `fast_report` strukturierte Diagnosen samt schwellenwertbasierter Empfehlungen.

## Schnellstart

### 1. Plugin installieren

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. Aktuelle Sitzungsleistung prüfen

Nach dem Neustart des Profils den Slash-Befehl in einer beliebigen Sitzung ausführen:

```text
/fast
```

Oder die letzten 5 gespeicherten Snapshots vergleichen:

```text
/fast --history 5
```

Ebenso kann der Agent direkt das Tool `fast_report` aufrufen, um maschinenlesbares JSON zu erhalten.

## Kernfunktionen

- **Fünf-Abschnitte-Diagnosebericht**: Schlüsselt Ladezeiten (`open` / `restore`), heuristische Spill-Treffer, Compactions (manuell/automatisch inkl. shadowed tokens), Kontextvolumen samt System-Prompt-Anteil sowie die LLM-Cache-Trefferquote auf.
- **Schwellenwertgesteuerte Empfehlungen**: Prüft konfigurierbare Grenzen für System-Prompt, Tool-Schemas, sichtbare Kontext-Tokens, minimale Cache-Trefferquote und Compactions.
- **Kein Overhead im Hot Path**: O(1)-Aggregation über `session/created`, `session/event` und `session/disposed` mit asynchronem Speichern alle `60s` in der Speicherdomäne `dsh_fast`.
- **Begrenzter Verlaufstrend**: Speichert standardmäßig bis zu `20` Snapshots pro Sitzung für Trendvergleiche per `/fast --history [n]`.

## Funktionsweise

![Architektur von dsh-fast: schreibgeschützte Event-Aggregation, asynchrone dsh_fast-Persistenz sowie /fast- und fast_report-Ausgabe](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` führt O(1)-Akkumulatoren im Speicher über den Sitzungs-Eventstrom ohne abfangende Request-Middleware.
2. Ein Hintergrund-Timer schreibt alle `sampling.snapshotIntervalMs` (Standard `60000 ms`) einen Snapshot lokal nach `dsh_fast` und begrenzt den Verlauf auf `sampling.maxHistorySamples` (Standard `20`).
3. Bei `/fast` oder `fast_report` werden Live-Zustand und gespeicherter Verlauf kombiniert und gegen die konfigurierten Schwellenwerte ausgewertet.

## Befehle, Tools und Oberfläche

| Einstieg | Typ | Zweck |
|---|---|---|
| `/fast` | Slash-Befehl | Gibt den Fünf-Abschnitte-Diagnosebericht samt Empfehlungen aus |
| `/fast --history [n]` | Slash-Befehl | Vergleicht die letzten `n` gespeicherten Leistungs-Snapshots der Sitzung |
| `fast_report` | Modell-Tool (ohne Parameter) | Liefert strukturiertes JSON zur Selbstdiagnose des Agenten |

## Konfiguration

Die 7 wichtigsten Optionen im Überblick; alle 11 Parameter und Standardwerte stehen in [docs/configuration.md](docs/configuration.md).

| Schlüssel | Typ | Standard | Beschreibung |
|---|---|---|---|
| `enabled` | `boolean` | `true` | Hauptschalter für das Diagnose-Sampling |
| `privacy.includeCwd` | `boolean` | `false` | Aktuelles Arbeitsverzeichnis in Snapshots und Berichten speichern (standardmäßig aus) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | Intervall (ms) für asynchrones Speichern in `dsh_fast` |
| `sampling.maxHistorySamples` | `number` | `20` | Maximale Anzahl gespeicherter Snapshots pro Sitzung |
| `thresholds.systemPromptTokens` | `number` | `20000` | Warnschwelle für die Größe des System-Prompts (Tokens) |
| `thresholds.surfaceTokens` | `number` | `60000` | Warnschwelle für sichtbare Kontext-Tokens pro Anfrage |
| `spill.detectSpilledResults` | `boolean` | `true` | Aktiviert die heuristische Erkennung übergroßer Tool-Ausgaben |

## Sicherheitsgrenzen, Berechtigungen und bekannte Einschränkungen

- **Rein lokal, kein Netzwerk**: Deklariert keine Netzwerkberechtigungen und sendet keine Daten nach außen. `privacy.includeCwd` ist standardmäßig `false`. Details siehe [PRIVACY.md](PRIVACY.md) und [SECURITY.md](SECURITY.md).
- **Deklarierte Berechtigungen**: `session:read`, `session:write` (für `dsh_fast`) und `native-code:none`.
- **Host-seitige Prompt-Zusammenführung**: `skills` und `AGENTS.md` werden vom Host gemeinsam im System-Prompt montiert und lassen sich im Read-only-Eventstrom nicht getrennt ausweisen.
- **Heuristische Spill-Erkennung**: `spill`-Zählungen beruhen auf dokumentierten Heuristiken und dienen als Richtungsindikator.
- **Hinweis zu `/fast`-Namenskollisionen**: Falls `commandUi` bereits einen eigenen `/fast`-Kurzbefehl registriert, nutzen Sie stattdessen direkt das Tool `fast_report`.

## Kompatibilität

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0` (inkl. `0.4.1-alpha.1` PTC-Standardmodus).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.3.0`, `@deepseek-ai/schemastery ^3.20.0`.
- **Reines JavaScript**: Keine nativen Addons; läuft unter Linux, macOS und Windows.

## Erweiterungen und fortgeschrittene Nutzung

- **Kontextbudgets anpassen**: Erhöhen Sie `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens` oder `thresholds.surfaceTokens` in großen Monorepos oder bei vielen MCP-Tools.
- **Automatisierte Selbstprüfung**: Lassen Sie den Agenten an Meilensteinen langer Aufgaben `fast_report` aufrufen, um sinkende `cacheHitRateFloor` oder steigende `compactionShadowTokens` früh zu erkennen.

## FAQ

**Verlangsamt `dsh-fast` Antworten oder verbraucht es zusätzliche Tokens?**
Nein. Aggregation und Speicherung laufen asynchron außerhalb des Hot Paths; Tokens fallen nur an, wenn das Modell `fast_report` explizit aufruft.

**Warum werden `skills` und `AGENTS.md` nicht getrennt ausgewiesen?**
Der aktuelle DeepSeek Harness Host führt beide vor der Event-Emission im System-Prompt zusammen, sodass `dsh-fast` sie gebündelt misst.

**Wann `dsh-fast` und wann `dsh-observe` einsetzen?**
Beide ergänzen sich: `dsh-fast` liefert sofortige lokale Einzelsitzungs-Diagnose ohne Konfiguration und Netzwerk; `dsh-observe` exportiert Langzeit-Traces und Kosten an OTLP / Langfuse.

## Ökosystem und Interoperabilität

- Zusammen mit **dsh-observe**: Lokale Engpässe sofort per `/fast` prüfen, Langzeittrends über OTLP / Langfuse auswerten.
- Zusammen mit **dsh-mcp-panel**: Meldet `fast_report` hohe `toolSchemaTokens`, lassen sich ungenutzte MCP-Server gezielt abschalten.
- Vollständige Übersicht aller PerryLink-DSH-Plugins in [docs/family.md](docs/family.md).

## Entwicklung und Lizenz

```sh
pnpm install
pnpm run check
pnpm run build
```

Änderungsverlauf siehe [CHANGELOG.md](CHANGELOG.md), Drittanbieterhinweise siehe [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Lizenziert unter [Apache-2.0](LICENSE).
