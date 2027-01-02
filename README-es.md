# dsh-fast

[![npm](https://img.shields.io/npm/v/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fast/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fast/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fast?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fast)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fast?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fast?ref=badge)

**Descubre dónde se ralentizó realmente una sesión: latencia, presupuesto de contexto y tasa de aciertos de caché en una sola pantalla.**
*Diagnóstico de rendimiento de solo lectura para DeepSeek Harness: tiempo de carga de sesión, volcados (spill), recuentos de compactación, proporción de tokens de inyección de contexto y tasa de aciertos de caché LLM mediante `/fast` y `fast_report`, persistidos en `dsh_fast` con muestreo asíncrono fuera de la ruta del modelo.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `>=24.9.0 <25 || >=26.13.1` · Apache-2.0 · Complemento comunitario, sin afiliación con DeepSeek · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **19,594** (2026-08-17 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-17:2026-12-21/dsh-fast); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Real DSH Web UI screenshot showing the expanded fast_report tool-result card](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## Descripción general

Cuando una sesión larga se ralentiza o se dispara el consumo de tokens, rara vez resulta evidente si el cuello de botella es el tiempo de restauración de la sesión, las salidas de herramientas volcadas, las compactaciones repetidas, un prompt del sistema sobredimensionado o la deriva de prefijo que rompe la caché de prompts del LLM. `dsh-fast` agrega eventos de sesión en tiempo O(1) sin hooks en cascada y sin llamadas de red salientes, ofreciendo un informe de diagnóstico bajo demanda mediante `/fast` y `fast_report` junto con recomendaciones guiadas por umbrales.

## Inicio rápido

### 1. Instala el complemento

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. Inspecciona el rendimiento de la sesión en vivo

Después de reiniciar el perfil, ejecuta el comando slash en cualquier sesión:

```text
/fast
```

O inspecciona las últimas 5 instantáneas persistidas:

```text
/fast --history 5
```

También puedes pedir al agente que invoque la herramienta `fast_report` para obtener diagnósticos JSON legibles por máquina.

## Capacidades principales

- **Informe de diagnóstico en cinco secciones**: Desglosa la carga de sesión (latencia `open` / `restore`), recuento heurístico de volcados, totales de compactación (manual frente a automática más tokens sombreados), volumen de contexto y desglose del prompt del sistema, y tasa de aciertos de caché LLM (entrada, lectura de caché, escritura de caché, salida, tasa de aciertos).
- **Sugerencias guiadas por umbrales**: Evalúa presupuestos configurables para tokens del prompt del sistema, tokens de esquemas de herramientas, tokens visibles, piso de tasa de aciertos de caché y recuentos de compactación para destacar la mejora de mayor impacto.
- **Fuera de la ruta crítica del modelo**: Procesa `session/created`, `session/event` y `session/disposed` en memoria O(1) y guarda instantáneas en un temporizador asíncrono de `60s` en `dsh_fast` sin bloquear turnos ni llamadas a herramientas.
- **Tendencia histórica acotada**: Retiene hasta `20` instantáneas por sesión de forma predeterminada para que `/fast --history [n]` pueda rastrear el crecimiento del contexto y la tasa de aciertos de caché a lo largo del tiempo.

## Cómo funciona

![dsh-fast architecture: read-only session event folding, async dsh_fast persistence, and /fast + fast_report rendering](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` mantiene acumuladores en memoria O(1) sobre `session/created`, `session/event` y `session/disposed` sin registrar middleware que intercepte solicitudes.
2. Un temporizador en segundo plano guarda instantáneas acotadas cada `sampling.snapshotIntervalMs` (`60000 ms` por defecto) en el dominio de almacenamiento local `dsh_fast`, recortando el historial a `sampling.maxHistorySamples` (`20` por defecto).
3. Al invocar `/fast` o `fast_report`, combina el acumulador en vivo con el historial persistido y evalúa los umbrales configurados para mostrar el informe y las sugerencias.

## Comandos, herramientas e interfaz

| Superficie | Tipo | Propósito |
|---|---|---|
| `/fast` | Comando slash | Mostrar el informe de diagnóstico de cinco secciones y sugerencias para la sesión actual |
| `/fast --history [n]` | Comando slash | Comparar las `n` instantáneas de rendimiento persistidas más recientes de la sesión actual |
| `fast_report` | Herramienta de modelo (sin argumentos) | Devolver diagnósticos JSON estructurados para que el agente inspeccione su propio contexto y salud de caché |

## Configuración

La tabla siguiente muestra los 7 ajustes más comunes. Consulta [docs/configuration.md](docs/configuration.md) para las 11 claves y valores predeterminados.

| Clave | Tipo | Predeterminado | Descripción |
|---|---|---|---|
| `enabled` | `boolean` | `true` | Interruptor principal para el muestreo de diagnóstico |
| `privacy.includeCwd` | `boolean` | `false` | Incluir el directorio de trabajo actual en instantáneas e informes persistidos (desactivado por defecto) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | Intervalo (ms) para persistencia asíncrona de instantáneas en `dsh_fast` |
| `sampling.maxHistorySamples` | `number` | `20` | Máximo de instantáneas históricas retenidas por sesión |
| `thresholds.systemPromptTokens` | `number` | `20000` | Umbral de advertencia para el tamaño en tokens del prompt del sistema |
| `thresholds.surfaceTokens` | `number` | `60000` | Umbral de advertencia para los tokens visibles de contexto por solicitud |
| `spill.detectSpilledResults` | `boolean` | `true` | Habilitar detección heurística de resultados de herramientas volcados por tamaño excesivo |

## Límites de seguridad, permisos y limitaciones conocidas

- **Solo local, cero red**: No declara permisos de red y no envía nada fuera del host. `privacy.includeCwd` está en `false` por defecto para evitar persistir rutas de directorios locales. Consulta [PRIVACY.md](PRIVACY.md) y [SECURITY.md](SECURITY.md).
- **Permisos declarados**: Usa `session:read`, `session:write` (para el dominio de almacenamiento `dsh_fast`) y `native-code:none`.
- **Agrupación de prompt del host**: En este host, `skills` y `AGENTS.md` se ensamblan juntos dentro del prompt del sistema y no pueden separarse en cubos de tokens distintos a partir de eventos de sesión de solo lectura.
- **Detección heurística de volcados**: Los recuentos de resultados volcados emplean una heurística documentada y sirven como indicador direccional en lugar de un contador exacto del núcleo.
- **Aviso sobre el nombre del comando `/fast`**: Si el `commandUi` de tu cliente ya registra un atajo integrado `/fast`, el autocompletado puede colisionar; invoca directamente la herramienta `fast_report` como alternativa.

## Compatibilidad

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`.
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`.
- **Cordis / Schemastery**: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.4 || ~3.20.0-alpha.3`.
- **JavaScript puro**: Cero complementos nativos; funciona en Linux, macOS y Windows.

## Extensiones y uso avanzado

- **Presupuestos de contexto personalizados**: Sube `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens` o `thresholds.surfaceTokens` en monorepos grandes o configuraciones MCP pesadas para reducir advertencias ruidosas.
- **Autocomprobaciones del agente**: Indica a agentes de larga duración que invoquen `fast_report` en hitos para detectar a tiempo un `cacheHitRateFloor` bajo o un `compactionShadowTokens` elevado.

## Preguntas frecuentes

**¿`dsh-fast` ralentiza las respuestas o consume tokens adicionales?**
No. La agregación de eventos y la persistencia de instantáneas se ejecutan de forma asíncrona fuera de la ruta crítica del modelo; solo se usan tokens si el modelo invoca explícitamente `fast_report`.

**¿Por qué `skills` y `AGENTS.md` no se desglosan por separado en el informe?**
El host actual de DeepSeek Harness combina ambos en el prompt del sistema antes de emitir eventos de sesión de solo lectura, por lo que `dsh-fast` los informa juntos bajo el volumen del prompt del sistema.

**¿En qué se diferencia `dsh-fast` de `dsh-observe`?**
Se complementan: `dsh-fast` ofrece diagnósticos locales instantáneos sin configuración dentro de una sesión activa, mientras que `dsh-observe` exporta trazas y métricas a largo plazo hacia backends OTLP y Langfuse.

## Ecosistema e interoperabilidad

- Combínalo con **[dsh-observe](https://github.com/PerryLink/dsh-observe)** para unir diagnósticos locales en vivo (`/fast`) con telemetría de flota OTLP/Langfuse a largo plazo.
- Combínalo con **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)**: cuando `fast_report` señale `toolSchemaTokens` elevados, desactiva servidores MCP inactivos desde el panel para recuperar presupuesto de contexto.
- Consulta [docs/family.md](docs/family.md) para ver el catálogo completo de 99 complementos PerryLink DSH.

## Desarrollo y licencia

```sh
pnpm install
pnpm run check
pnpm run build
```

Consulta [CHANGELOG.md](CHANGELOG.md) para el historial de versiones y [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para avisos de terceros. Licenciado bajo [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->
