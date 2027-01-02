# dsh-fast

**Identifiez en un écran ce qui ralentit une session : latence, budget de contexte et taux de succès du cache LLM.**
*Read-only performance diagnostics for DeepSeek Harness: session load timing, spill hits, compaction counts, context-injection token share, and LLM cache hit rate via `/fast` and `fast_report`, persisted in `dsh_fast` with async sampling off the model path.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (vérifié `0.4.1-alpha.1` mode PTC par défaut) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin communautaire, non affilié à DeepSeek · [简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

```sh
dsh plugin --profile <name> add dsh-fast
```

![Capture réelle de l'interface DeepSeek Harness Web UI affichant la carte d'outil fast_report](docs/assets/dsh-fast-tool-card-2026-12-13.png)

## Présentation

Lorsqu'une longue session ralentit ou que la consommation de tokens grimpe, il est difficile de savoir si le goulot vient du chargement de l'historique, des sorties d'outils débordées (spill), de compactions répétées, d'un prompt système trop lourd ou d'une dérive de préfixe cassant le cache LLM. `dsh-fast` agrège les événements en lecture seule en O(1), sans hook sur le chemin critique ni appel réseau sortant, et fournit un diagnostic structuré avec recommandations via `/fast` et `fast_report`.

## Démarrage rapide

### 1. Installer le plugin

```sh
dsh plugin --profile <name> add dsh-fast
```

### 2. Inspecter la session courante

Après redémarrage du profil, exécutez dans n'importe quelle session :

```text
/fast
```

Pour comparer les 5 derniers instantanés enregistrés :

```text
/fast --history 5
```

Vous pouvez également demander à l'agent d'appeler l'outil `fast_report` pour obtenir un diagnostic JSON structuré.

## Capacités principales

- **Rapport en cinq sections** : détaille le temps de chargement (`open` / `restore`), les occurrences heuristiques de spill, les compactions (manuelles/automatiques et shadowed tokens), le volume de contexte et du prompt système, ainsi que le taux de succès du cache LLM.
- **Recommandations guidées par seuils** : évalue les budgets configurables (prompt système, schémas d'outils, tokens visibles, plancher de cache, compactions) pour cibler le levier le plus efficace.
- **Hors du chemin critique** : agrégation O(1) sur `session/created`, `session/event` et `session/disposed`, avec écriture asynchrone toutes les `60s` dans le domaine `dsh_fast`.
- **Historique borné** : conserve par défaut les `20` derniers instantanés par session pour suivre l'évolution via `/fast --history [n]`.

## Fonctionnement

![Architecture de dsh-fast : agrégation en lecture seule, persistance asynchrone dsh_fast et restitution via /fast et fast_report](docs/assets/dsh-fast-flow-v5-light.svg)

1. `dsh-fast` maintient des accumulateurs O(1) en mémoire sur le flux d'événements de session sans enregistrer de middleware d'interception.
2. Un minuteur d'arrière-plan persiste des instantanés toutes les `sampling.snapshotIntervalMs` (`60000 ms` par défaut) dans `dsh_fast`, bornés à `sampling.maxHistorySamples` (`20` par défaut).
3. `/fast` ou `fast_report` combine l'état courant avec l'historique persisté et applique les seuils pour produire le rapport et les suggestions.

## Commandes, outils et interface

| Surface | Type | Rôle |
|---|---|---|
| `/fast` | Commande slash | Affiche le rapport de diagnostic en cinq sections et les recommandations |
| `/fast --history [n]` | Commande slash | Compare les `n` derniers instantanés persistés de la session |
| `fast_report` | Outil modèle (sans argument) | Retourne un rapport JSON structuré pour l'auto-diagnostic de l'agent |

## Configuration

Le tableau ci-dessous présente les 7 paramètres les plus courants. Les 11 clés complètes figurent dans [docs/configuration.md](docs/configuration.md).

| Clé | Type | Défaut | Description |
|---|---|---|---|
| `enabled` | `boolean` | `true` | Interrupteur principal de l'échantillonnage diagnostique |
| `privacy.includeCwd` | `boolean` | `false` | Inclure le répertoire de travail courant dans les instantanés et rapports (désactivé par défaut) |
| `sampling.snapshotIntervalMs` | `number` | `60000` | Intervalle (ms) d'écriture asynchrone dans `dsh_fast` |
| `sampling.maxHistorySamples` | `number` | `20` | Nombre maximal d'instantanés conservés par session |
| `thresholds.systemPromptTokens` | `number` | `20000` | Seuil d'alerte de taille du prompt système (tokens) |
| `thresholds.surfaceTokens` | `number` | `60000` | Seuil d'alerte du contexte visible par requête (tokens) |
| `spill.detectSpilledResults` | `boolean` | `true` | Active la détection heuristique des sorties d'outils volumineuses |

## Limites de sécurité, permissions et restrictions connues

- **100 % local, zéro réseau** : aucune permission réseau déclarée et aucune donnée envoyée à l'extérieur. `privacy.includeCwd` vaut `false` par défaut. Voir [PRIVACY.md](PRIVACY.md) et [SECURITY.md](SECURITY.md).
- **Permissions déclarées** : `session:read`, `session:write` (domaine `dsh_fast`) et `native-code:none`.
- **Regroupement hôte du prompt** : sur l'hôte actuel, `skills` et `AGENTS.md` sont assemblés dans le prompt système et ne peuvent pas être ventilés séparément depuis le flux en lecture seule.
- **Nature heuristique du spill** : le compteur `spill` est un indicateur heuristique directionnel.
- **Conflit potentiel sur `/fast`** : si votre client `commandUi` enregistre déjà un raccourci `/fast`, appelez directement l'outil `fast_report`.

## Compatibilité

- **DeepSeek Harness** : `>=0.4.0-rc.1 <0.5.0-0` (mode PTC `0.4.1-alpha.1` pris en charge).
- **Node.js** : `^24.22.3 || >=26.13.1`.
- **Cordis / Schemastery** : `@deepseek-ai/cordis ^4.3.0`, `@deepseek-ai/schemastery ^3.20.0`.
- **JavaScript pur** : aucun module natif ; compatible Linux, macOS et Windows.

## Extensions et usage avancé

- **Adapter les budgets de contexte** : relevez `thresholds.systemPromptTokens`, `thresholds.toolSchemaTokens` ou `thresholds.surfaceTokens` sur les grands monorepos ou configurations MCP denses.
- **Auto-contrôle d'agent** : invitez l'agent à appeler `fast_report` aux jalons clés des tâches longues pour détecter tôt une chute de `cacheHitRateFloor` ou une hausse de `compactionShadowTokens`.

## FAQ

**`dsh-fast` ralentit-il les réponses ou consomme-t-il des tokens supplémentaires ?**
Non. L'agrégation et la persistance s'exécutent de façon asynchrone hors du chemin critique ; des tokens ne sont utilisés que si le modèle appelle explicitement `fast_report`.

**Pourquoi `skills` et `AGENTS.md` ne sont-ils pas détaillés séparément ?**
L'hôte DeepSeek Harness fusionne les deux dans le prompt système avant d'émettre les événements en lecture seule ; `dsh-fast` les comptabilise donc ensemble.

**Comment choisir entre `dsh-fast` et `dsh-observe` ?**
Ils sont complémentaires : `dsh-fast` offre un diagnostic local immédiat sans configuration ni réseau, tandis que `dsh-observe` exporte la télémétrie multi-sessions vers OTLP et Langfuse.

## Écosystème et interopérabilité

- Combiner avec **dsh-observe** : diagnostic local instantané via `/fast` et suivi long terme OTLP / Langfuse.
- Combiner avec **dsh-mcp-panel** : si `fast_report` signale un `toolSchemaTokens` élevé, désactivez les serveurs MCP inactifs pour récupérer du budget.
- Catalogue complet des plugins PerryLink DSH : [docs/family.md](docs/family.md).

## Développement et licence

```sh
pnpm install
pnpm run check
pnpm run build
```

Historique des versions dans [CHANGELOG.md](CHANGELOG.md) et mentions tierces dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Distribué sous licence [Apache-2.0](LICENSE).
