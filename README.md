# dsh-local-qol

[English](#dsh-local-qol) · [中文](#中文)

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com/p/Yunado/dsh-qwen38-local-qol/) · [![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/yunado/dsh-qwen38-local-qol) · [![dshfind](https://dshfind.com/api/badge/Yunado/dsh-qwen38-local-qol?lang=zh)](https://dshfind.com/zh/plugins/Yunado/dsh-qwen38-local-qol?ref=badge) · [![License: MIT](https://img.shields.io/github/license/Yunado/dsh-local-qol)](https://github.com/Yunado/dsh-local-qol/blob/main/LICENSE)

[![dsh.so risk](https://www.dsh.so/badge/dsh-qwen38-local-qol.svg)](https://www.dsh.so/artifact/dsh-qwen38-local-qol/) · [![dsh.so install · dsh 0.1.6-alpha.2](https://www.dsh.so/badge/install/dsh-qwen38-local-qol@0.1.6-alpha.2.svg)](https://www.dsh.so/artifact/dsh-qwen38-local-qol/) · [![dsh.so install · dsh 0.1.5-rc.2](https://www.dsh.so/badge/install/dsh-qwen38-local-qol@0.1.5-rc.2.svg)](https://www.dsh.so/artifact/dsh-qwen38-local-qol/) · [![dsh.so install · dsh 0.2.0-rc.1](https://www.dsh.so/badge/install/dsh-qwen38-local-qol@0.2.0-rc.1.svg)](https://www.dsh.so/artifact/dsh-qwen38-local-qol/)

A quality-of-life plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) for running **local or remote OpenAI-compatible LLM servers** (Qwen3.8 / Qwen4, MiniMax-M3.1-Flash, DeepSeek, GLM and others), with no core patches and no pi-ai patch file. The plugin is named `dsh-local-qol`; some plugin-registry listings still use the old repository slug `dsh-qwen38-local-qol` until those listings are renamed.

- **Model support**: Qwen3.8-27B · Qwen3.8-Flash-Next · Qwen4-35B-A3B · MiniMax-M3.1-Flash · DeepSeek-V4.1-Flash · GLM-5.3-Flash
- **Serving engines**: any OpenAI-compatible `/v1` server, with dedicated wire dialects for llama.cpp `llama-server` (basalt, Maya and other compatible stacks), NInfer, TabbyAPI (ExLlamaV3) and oMLX (Apple Silicon MLX). Thinking budgets and tool fields are sent per dialect and honored when the server implements them, ignored otherwise. Production-tested through basalt and Maya.

## Install

```sh
dsh plugin --profile web add github:Yunado/dsh-local-qol#v0.4.7
```

Recommended: pin a release tag (newest tag listed on [Releases](https://github.com/Yunado/dsh-local-qol/releases)); drop the `#tag` fragment to track `main`, the bleeding edge.

DSH Desktop (runtime-tested on 0.3.0-rc.4): launch Desktop once so it initializes `$DSH_HOME/profiles/desktop`, fully quit it, install into that profile with the `dsh` command managed by Desktop itself (`dsh plugin --profile desktop add github:Yunado/dsh-local-qol#v0.4.7`), then reopen Desktop.

Fresh install: start `dsh web` after this; the plugin's bundle patch **declares** the **`qwen38`** agent preset (card name `Local mode`; full roster with the qol compaction backend) and points the profile default at it when no default is configured. Nothing is generated on disk at boot. New sessions use it automatically.

Upgrading an existing v0.3.x profile: **do not restart yet**. Stop `dsh web` first and follow [Upgrade from v0.3.x to v0.4.x](#upgrade-from-v03x-to-v04x) below. That installs the package and keeps the stable `qwen38` preset id, so ordinary v0.3.x sessions need no rewrite; the migration script only normalizes legacy `qwen38-qol` (and interim v0.4.0 `local`) ids to `qwen38` before v0.4.7 loads.

## DSH compatibility

| DSH host | Plugin | Status |
|---|---|---|
| 0.3.0-alpha.1 .. 0.3.x (<0.4.0; Node `^24.22.3` / `>=26.13.1`) | `#v0.4.7` | current line: named local profiles as composer model aliases, official-style Local LLM list/editor, local default-preset status line, stable preset id `qwen38` (card `Local mode`), 0.3.0-era standard roster, React 19 client runtime, exposed effort ladder off/low/medium/high/max with per-tier budgets and mapping, corrected Qwen4/MiniMax mapping, summary images kept by default, and tail-weighted tool-result pruning (2048/3072). Interface-checked on released `dsh-v0.3.0-alpha.1` and `rc.1..rc.4`; runtime-tested on CLI host `dsh-v0.3.0-rc.2` and DSH Desktop `0.3.0-rc.4` with the desktop profile |
| 0.2.2-alpha.2 - 0.2.2-rc.5 | `#v0.3.10` | last 0.2.2 line (React 18 client runtime); v0.3.3 and older presets fail to mount there: upstream merged `list_agents` into the control plugin and dropped the `@deepseek-ai/dsh-tool-subagent-control/list-agents` export the old roster row referenced |
| 0.2.1-alpha.1 - 0.2.2-alpha.1 (production ran 0.2.1-rc.2) | `#v0.3.3` | tested (production, 0.2.1-alpha.1 and 0.2.1-rc.2); older plugin tags fail every turn there, the host removed the built-in `{{cwd}}` prompt variable |
| 0.2.0-rc.2 | `#v0.3.2` or `#v0.3.3` | tested (production); v0.3.3 only removes content on top, no new host requirements |
| 0.1.7-alpha.1 - 0.2.0-rc.1 | `#v0.3.3` | should work, same seam batch, not exercised |
| 0.1.6-alpha.2 and older | `#v0.2.0` | supported line |

`main` targets the 0.3.0-era preset roster (`#v0.4.7`); 0.2.2-host users stay on `#v0.3.10`, older hosts on `#v0.2.0`.

## Upgrade from v0.3.x to v0.4.x

v0.4.7 keeps the stable `qwen38` preset id and only renames its card to `Local mode`, so existing v0.3.x chats keep working without a preset rewrite. The old per-dialect settings form becomes a named-profile list/editor and multi-profile model routing is added. Do **host first**, and keep the host stopped during migration.

1. **Stop `dsh web`** and any other process using this `DSH_HOME`; nothing should write sessions while they are migrated.
2. **Back up** the profile (`cordis.patch.yml`, `package.json`, `pnpm-lock.yaml`, optional `.bak` copies) and `$DSH_HOME/sessions`. The migration script also makes its own timestamped session backup.
3. **Host compatibility**: DSH must be **0.3.0-alpha.1 or newer within the 0.3.x line (`<0.4.0`)** with Node `^24.22.3` or `>=26.13.1`; interface-checked on released alpha.1 and rc.1..rc.4, runtime-tested on CLI `0.3.0-rc.2` and DSH Desktop `0.3.0-rc.4` with the desktop profile. If the host is 0.2.2, stay on plugin `#v0.3.10`; v0.4.7 cannot mount there.
4. **Install the v0.4 package** in the profile, without starting `dsh web` yet:

   ```sh
   cd <profile-dir>   # usually ~/.dsh/profiles/web; Windows: %USERPROFILE%\.dsh\profiles\web
   npm pkg set 'dependencies.dsh-local-qol=github:Yunado/dsh-local-qol#v0.4.7'
   pnpm install
   ```

5. **Leave the default preset id alone (or restore it)** in `cordis.patch.yml`. A v0.3.x profile normally pins:

   ```yaml
   - id: agent-preset-registry
     config:
       default: qwen38
       selectedDefault: qwen38
   ```

   keep both values `qwen38`. If an interim v0.4.0 build changed them to `local`, change both values back to `qwen38`. Provider/namespace ids (`provider: qwen38`, settings ns `qwen38`) never change. If no default is pinned, the plugin's bundle patch supplies the default `qwen38`.

6. **Normalize legacy session ids** (optional for ordinary v0.3.x profiles) while the host is still stopped. Set `DSH_HOME` when it is not the default `~/.dsh`; the script reads `$DSH_HOME/sessions` and writes timestamped backups to `$DSH_HOME/session-preset-migration-backup/<timestamp>`:

   ```powershell
   # Windows PowerShell; omit DSH_HOME when using the default
   $env:DSH_HOME = "$env:USERPROFILE\.dsh"
   node "$env:USERPROFILE\.dsh\profiles\web\node_modules\dsh-local-qol\scripts\migrate-session-preset.mjs"
   ```

   ```sh
   # POSIX shells
   node ~/.dsh/profiles/web/node_modules/dsh-local-qol/scripts/migrate-session-preset.mjs
   ```

   Optional arguments: `[sessionsDir] [backupDir]`. The script rewrites only the session header `agentPreset` and `agent-preset/selected` events from legacy `qwen38-qol` (or interim v0.4.0 `local`) to canonical `qwen38`; provider ids, model ids and request bodies are untouched. Sessions already recording `qwen38` stay byte-identical. It handles v3 and v4 concatenated Zstandard logs, preserves the DSH first-frame header-only invariant and original trailing newline, backs up each file before overwrite, round-trip verifies, is idempotent, and refuses a torn frame before changing anything. It does **not** edit your profile config; step 5 is separate.
7. **Start `dsh web`**. Verify Agent presets shows `Local mode` (`qwen38`) as default, Settings → Local LLM opens the profile list with the legacy Default card, and an old session can resume. Add or edit custom profiles there if wanted.
8. **Rollback**: stop `dsh web`, restore the backed-up profile files and the session backup, repin the previous plugin tag, restart. The migration script's backups are under `<DSH_HOME>/session-preset-migration-backup/`.

![the declared Local mode preset on the Agent presets page](<docs/preset-en-v040.png>)

> DSH 0.3.0 localizes only shipped preset metadata; custom preset names/descriptions are fixed strings in every locale. This preset therefore publishes a short static name `Local mode` so card, session and composer labels fit in every locale, plus a compact bilingual description with one sentence per language that fits the card's four-line clamp. The same strings are shown in both locales.

## What it supports

- **One OpenAI-compatible adapter with four wire dialects.** `llamacpp` covers standard llama-server-compatible stacks; `ninfer`, `tabbyapi` and `omlx` add their dialect-specific effort/budget placements. `effortField` and `budgetField` separately route the effort name and the budget number. The dialect and routing fields are config/env knobs; the settings tab edits named server profiles built on this single adapter.
- **Optional session affinity hint.** Ordinary chat requests (purpose unset) and `auto-review` requests that carry a session id include `x-session-id`, set to the raw session id string unchanged. Compaction and session-title calls, and requests without a session id, omit it. This optional hint is for local or gateway backends that support `x-session-id` session affinity; backends without that support ignore it. It changes no URL, body, model parameter, other header, or stream parsing.
- **Experimental reviewer controls (opt-in).** Inside each profile's **Advanced settings**, an **Experimental reviewer controls** Switch mirrors the other boolean controls and starts **off**. While off, both fields are hidden and behavior stays byte-identical to v0.4.5. Turning it on reveals the fields, seeds **Reviewer output cap** (`reviewMaxTokens`, env `DSH_LOCAL_QOL_REVIEW_MAX_TOKENS`) at `4096`, and scrolls the controls into view. The cap bounds total generated tokens for `auto-review` requests only, including hidden thinking and final JSON; clearing it or setting `0` lifts the cap. **Reviewer reasoning effort** (`reviewEffort`, env `DSH_LOCAL_QOL_REVIEW_EFFORT`) defaults to the short option `Inherit`; choices are `inherit`, `off`, `low`, `medium`, `high`, `max`, overriding only `auto-review` and reusing the profile's ordinary effort mapping and budgets (`Off` disables reviewer thinking). Reaching the cap makes DSH fail closed (`AUTO_REVIEW_FAILED`, tool body not executed); lower reviewer effort may reduce review accuracy. Ordinary chat, compaction, session-title, and the affinity hint are unchanged.
- **Effort ladder and thinking budget cap.** The ladder is always exposed as **off/low/medium/high/max**, default `medium`. The **Thinking budget cap** switch (`effortControl`) controls only the per-tier reasoning budget: ON sends the selected effort name plus its cap; OFF still sends the selected effort name and keeps `enable_thinking: true`, but omits the reasoning budget cap, so thinking is bounded only by the output cap. Auxiliary compaction and title calls always force thinking off. The per-tier budgets default to **low 2048 / medium 4096 / high 8192 / max 16384**; the default output cap is **32768** and the answer-room guard always reserves **8192** tokens under the cap. Legacy `xhigh` is a hidden alias mirroring `max`.
- **Automatic mapping with manual override.** Mapping follows model-family hints, `/v1/models` metadata, and supported-name lists parsed from HTTP 400 validation errors (nearest exact/higher/lower tier rules), remembered for the process, with one retry after learning. Manual `thinkingLevelMap` entries win tier by tier through the Advanced fold's inline **Manual effort mapping** section: off = automatic; on = four exposed tiers (`low/medium/high/max`) with editable wire names. Only tiers whose sent name differs from the tier name are pre-filled; identity mappings stay blank and show that tier's own name as placeholder (`low`, `medium`, `high`, `max`). The top-row-is-DSH / lower-row-is-sent-name explanation lives in the `?` help.
- **Compaction backend and token trigger.** Summarization prefills are trimmed (recent reasoning only, images to text placeholders or kept, tool results capped). The summary call runs thinking-off and derives its output cap per call from the trimmed prefill and the context window; a prefill that cannot fit either side is refused before the call with the geometry numbers named. Automatic compaction fires at an independent **absolute token** trigger, no longer a percent slider that rewrites the output cap. Auto derives it per profile as `R = max(ceil(15%×W), min(16384, ceil(25%×W)), O+G)`, `T = W − R`, where `W` is contextWindow, `O` maxTokens and `G` the wall guard; manual can pin `1 ≤ T ≤ W−O−G`. Editing one field never changes another. Only impossible geometry (`O+G ≥ W`, budget-room failure, or manual `T` out of range) refuses save; a working trigger below 50% of the context window shows a non-blocking yellow warning. The compaction row is mounted by the `qwen38` preset (card name Local mode).
- **Tail-weighted tool-result pruning.** The `qwen38` preset configures DSH's deterministic tool-result pruner at `thresholdChars: 8192`: only text content above that Unicode code-point limit is shortened. Above the threshold it retains the leading `headChars: 2048` and trailing `tailChars: 3072` around the fixed 39-code-point removal marker, emitting 5159 characters in total, the same as stock `4096/1024`. The extra tail budget keeps more test verdicts, stack tails and exit reasons, while the 2048-character head still retains opening context. This is preset configuration only (issue #10); it does not change ordinary chat or the compaction backend.
- **Vision in tool results.** Resolved image blocks nested in tool results travel as multimodal tool messages (`image_url` content arrays); unreadable images degrade to text placeholders. Image pricing is pinned for the llama.cpp and NInfer families.
- **Stream integrity checks.** A stream is complete only when the server reports a `finish_reason`; a cut-off stream (including a proxy's premature `[DONE]`) fails with `PROVIDER_PROTOCOL_ERROR` instead of being treated as a finished answer, tool call, or summary. Normal `stop` / `tool_calls` / `length` endings and the non-streaming path are unchanged.
- **Tool-roster change notes.** Developer tool-addition or tool-removal messages ride as factual system notes (`Removed: …` / `Added: …`) ahead of the turn, so small local models do not retry tools that disappeared (issue #9).
- **Named local profiles and a Models-style settings page.** `Local LLM` opens on a profile list: the non-removable legacy **Default** plus custom profiles, each with name/node text and Edit/Delete, and a full-width **Add local profile** entry. Edit/Add opens the shared control card: **Server base URL** and **Model**, then **Advanced settings** with the API key, context/output caps, Thinking budget cap switch, inline Thinking budgets and Manual effort mapping sections, and compaction controls. Saving returns to the list. Each custom profile is a model alias under `Local LLM` in the composer picker; selecting it binds the session to that alias, the adapter routes to that profile's server and wire model, and compaction uses exact per-profile `modelPolicies`. The legacy default keeps its original model id so old sessions keep working. A status line below the page header reads the optional preset roster and shows whether `Local mode` is the current default agent preset (green), another preset is default or `Local mode` is unregistered (amber), or the roster cannot be read (grey).

## The settings tab

DSH Settings → **Local LLM**:

Opening a profile shows it in the shared card editor; the capture below has **Advanced settings**, **Manual trigger** and **Set sent names manually** enabled for illustration:

![the expanded Local LLM profile editor, Advanced settings open](<docs/tab-edit-en-v040.png>)

- The opening profile list shows each saved server as a compact card: profile title, **Default** tag on the legacy top-level profile, its base URL (node address), **Edit** (official Models-style compact outlined button), and **Delete** (compact red text button) on custom profiles. The legacy default cannot be deleted; deleting a custom profile asks for confirmation.
- The dashed **+ Add local profile** entry below the list opens a blank starter draft. **Edit** opens that profile in the shared card editor: a filled `--dsw-alias-bg-module-platform` grey editing surface exactly like the official Models editor, with no top back link.
- The card's primary fields are **Server base URL** and **Model**. The model id doubles as the profile card and selector name; UI saves clear `displayName`. The legacy default saves the top-level form and clears any old `line` selector; a custom profile saves its complete record under `profiles.<stable-id>`.
- **Advanced settings** holds:
  - **API key**: masked by default with a reveal button; leave empty when the server needs no authentication (requests then send no API key).
  - **Context window** and **Output cap**.
  - **Thinking budget cap**: the switch directly below the window caps. It controls only whether the per-tier reasoning budget cap rides the request. ON sends the selected effort name plus its cap; OFF still sends the selected effort name with thinking enabled and bounded only by the output cap, and shows the short one-line note. Its `?` help explains both states.
  - **Thinking budgets**: inline (no secondary fold) when the budget cap is ON; four numeric caps for low/medium/high/max.
  - **Manual effort mapping**: inline and independent of the cap switch. Its switch label is **Set sent names manually**. When on, each untouched tier shows its own name as grey placeholder (`low`, `medium`, `high`, `max`), and only changed tiers are pre-filled from the model hint. The top-row-is-DSH / lower-row-is-sent-name explanation lives in the `?` help.
  - **Experimental reviewer controls**: a Switch in the same row pattern as the images/trigger toggles, off by default; off hides its fields completely. The Switch sits at the right like the other boolean controls, and values are persisted only while it is enabled. Turning it on scrolls the revealed block into view above the sticky action footer and, when no positive cap is stored, starts **Reviewer output cap** at `4096`. The numeric field has no placeholder; clearing it or `0` lifts the cap, and its `?` help explains the cap, fail-closed behavior, and why values below 4096 leave little headroom for reviewer thinking. Positive values cap only `auto-review` output, including hidden thinking and final JSON. **Reviewer reasoning effort** is a short six-choice select: `Inherit` (default) / `Off` / `Low` / `Medium` / `High` / `Max`; `Off` disables reviewer thinking, while other tiers override reviewer effort using this profile's mapping and budgets. Turning the Switch off clears both overrides on save. Neither setting changes ordinary chat.
  - **Compaction trigger**: independent absolute token trigger. The row shows a compact read-only status like `85% · ~891.3K / 1M`: percent and approximate trigger / context-window size. Sizes below 1M use K; at or above 1M they switch to M. Auto is based on this profile's context window (`W`) and output cap (`O`), not on the output cap alone: `R = max(ceil(15%W), min(16384, ceil(25%W)), O+G)`, `T = W−R`. The 15% is a default breathing reserve borrowed from OpenCode, not a hard requirement; `O+G` already reserves roughly 15% on a 1M window with a 125,829 output cap, so there the two rules nearly coincide. Turning the unlabeled switch on makes the token slider adjustable; the status reflects the slider, the separate right-hand percentage is gone, and **Slider max N tokens** (`W−O−G`) is shown on the right of the same status line only in manual mode (hidden in auto). The `?` help states all of this. Values are `1..W−O−G`; impossible geometry is red and save-blocked, while a working trigger under 50% of the context window shows a yellow non-blocking warning and can still be saved.
  - **Keep images in summaries**: switch, default ON; turn it off to strip images to placeholders (recommended when vision is offloaded to CPU).
  - **Keep recent reasoning** and **Tool result cap**. The first field's `?` explains that only thinking blocks from those recent assistant turns are kept in the summarizer prefill; visible answers and tool calls are unchanged, and `0 = off` strips all thinking.
- **Action row**: the editor ends with an official Models-style sticky footer inside the grey card: **Cancel** (outline button) on the left discards the draft and returns to the profile list; **Save** (primary button) on the right commits the selected profile, returns to the list, and shows a saved notice. The legacy default keeps its original model id; custom profiles route through their generated stable alias. Deleting a custom profile removes only its `profiles.<id>` entry; sessions bound to that alias must choose another model. Legacy per-dialect `lines` blocks are ignored and the legacy `line` selector is cleared on a default save.

Config-only fields not shown in the tab: `dialect`, `effortField`, `budgetField`, `defaultEffort`, `defaultThinkingBudget`, `displayName`, `includeUsage`, `summarize.capRatio`, and the legacy `line`/`lines` structure. Set these in the profile patch or (where supported) environment variables. Custom profiles live in the `profiles` map (keyed by stable routing id); new tab profiles start with `llamacpp`, top-level `reasoning_effort`, and `reasoning_budget_tokens` routing defaults.

## Tunables

The settings tab is the primary entry; headless profiles and patch/env accept the same fields. An id-targeted patch replaces the whole config object; env fills what the patch leaves unset. The env prefix is `DSH_LOCAL_QOL_*`, and legacy `DSH_QWEN38_*` names are still read.

| Area | Fields (env vars where supported) | Defaults |
|---|---|---|
| Server | `baseURL`, `model`, `displayName`, `apiKey` (`_BASE_URL` / `_MODEL` / `_DISPLAY_NAME` / `_API_KEY`) | per-dialect port ladder: `http://localhost:8080/v1` (llamacpp), `8081` (ninfer), `8082` (tabbyapi), `8083` (omlx); model `local-model`; display name unset; no API key |
| Named profiles | `profiles.<id>` (dict keyed by stable routing alias; the tab's Add/Edit/Delete manage it) | `{}`; the legacy default stays the top-level fields above |
| Dialect and wire routing | `dialect` (`_DIALECT`), `effortField` (`_EFFORT_FIELD`), `budgetField` (`_BUDGET_FIELD`) | `llamacpp`; effort field falls back to `kwargs` for llamacpp and `top` otherwise (the shipped bundle sets `top`); budget field `reasoning_budget_tokens`, or `thinking_budget` for omlx |
| Window | `contextWindow` (`_CONTEXT_WINDOW`), `maxTokens` (`_MAX_TOKENS`) | `131072`, `32768` on every dialect |
| Thinking budgets | `thinkingBudgets` (config only) | `{ low: 2048, medium: 4096, high: 8192, xhigh: 16384, max: 16384 }`; legacy low/medium/xhigh-only profiles expand the old top xhigh onto high/max |
| Reasoning and budget | `defaultEffort` (`_DEFAULT_EFFORT`), `effortControl` (patch only), `defaultThinkingBudget` (patch only), `thinkingLevelMap` (patch only), `includeUsage` (patch only) | `medium`, `true`, `16384`, `{}`, `true` |
| Experimental reviewer | `reviewMaxTokens` (`_REVIEW_MAX_TOKENS`), `reviewEffort` (`_REVIEW_EFFORT`) | resolved default: cap unset/off, effort `inherit`; turning the UI Switch on seeds `reviewMaxTokens` to `4096` when no positive cap is stored. Cap accepts `0` or a positive integer; effort accepts `inherit`, `off`, `low`, `medium`, `high`, `max` |
| Prefill trim | `summarize.images`, `summarize.keepTurns`, `summarize.toolChars`, `summarize.capRatio` (`_SUMMARIZE_IMAGES`, `_SUMMARIZE_KEEP_TURNS`, `_SUMMARIZE_TOOL_CHARS`, `_SUMMARIZE_CAP_RATIO`) | `keep`, `5`, `2000`, `0.75` |
| Compaction trigger | `compactTriggerAuto`, `compactTriggerTokens` (tab; patch either field), legacy `compactThresholdPct` read-compatible | auto token trigger: `R=max(ceil(15%W), min(16384, ceil(25%W)), O+G)`, `T=W−R`; manual token `1..W−O−G`; legacy percent 50..99 preserved as equivalent manual token |
| Tool-result pruner (preset only) | `thresholdChars`, `headChars`, `tailChars` on `tool-result-pruner` in the `preset-local` compaction group (not a plugin Config/env field) | `8192`, `2048`, `3072`; above threshold text is head + 39-code-point marker + tail = `5159` code points |

### Settings and fields explained

#### 1. Server connection

- **Server (`baseURL`)**: the OpenAI-compatible API endpoint, usually ending in `/v1`. The four dialect slots form a non-colliding default ladder: llama.cpp 8080, NInfer 8081, TabbyAPI 8082, oMLX 8083. The tab shows a non-blocking inline warning when the URL does not end in `/v1`; a custom path can still be saved and requests use it as entered.
- **Model (`model`)**: the server's model identifier or alias (for example `DeepSeek-V4.1-Flash` or `Qwen3.8-27B-MLX-8bit`). It is also the card and composer selector name.
- **API key (`apiKey`)**: optional bearer token. UI input masks the stored value; blank uses `DSH_LOCAL_QOL_API_KEY` when set, otherwise no auth header.
- **Display name (`displayName`)**: config/env only; the tab clears it so the model id is shown.
- **Dialect (`dialect`)**: `llamacpp`, `ninfer`, `tabbyapi`, `omlx`. It chooses the default wire placement; `effortField` (`top` / `kwargs` / `both`) and `budgetField` (`reasoning_budget_tokens` / `thinking_budget` / `none`) override placement per request.
- **Thinking-budget keys**: `thinkingBudgets` keys are `low`, `medium`, `high`, `max` plus the hidden `xhigh` alias. Missing upper tiers are filled from the built-in defaults; a legacy top-only `xhigh` map expands onto both `high` and `max`.

#### 2. Window, effort and budgets

- **Context window (`contextWindow`)**: total prompt plus response capacity. DSH uses it for pressure compaction and the context meter.
- **Output cap (`maxTokens`)**: maximum generated tokens per response; thinking and the visible answer share it. When thinking budgets ride a normal request (`effortControl !== false` and `budgetField !== 'none'`), every promoted budget and `defaultThinkingBudget` must leave at least 8192 tokens under the cap; saves and server validation share that rule and refuse a violating combination. With the budget cap off or `budgetField: 'none'`, dormant budgets are not sent and do not block save.
- **Thinking budget cap (`effortControl`)**: default `true`. The effort selector is always exposed. ON sends the chosen mapped effort name plus its per-tier reasoning budget cap; OFF still sends the mapped effort name and `enable_thinking: true`, but omits the reasoning budget cap, so thinking is bounded only by the output cap. Compaction/title auxiliary calls force thinking off regardless.
- **Thinking budgets (`thinkingBudgets`)**: default caps 2048 / 4096 / 8192 / 16384 for low / medium / high / max.
- **Default effort (`defaultEffort`)**: default `medium`; off/low/medium/high/max (legacy xhigh becomes max). Config/env only, since the per-turn composer picks the active effort.
- **Default thinking budget (`defaultThinkingBudget`)**: declared server-side thinking ceiling kept inside the room guard; config only, not sent on the wire.
- **Manual effort mapping (`thinkingLevelMap`)**: sparse tier-to-wire-name overrides, active whether or not the budget cap is on. It maps only the effort name sent on the wire; when the cap is on, the per-tier budget stays the selected tier's own budget. Empty entries mean automatic mapping. UI writes all exposed keys explicitly (with blanks) to clear stale overrides.

#### 3. Compaction and trimming

Automatic pressure compaction summarizes older history when the context fills:

- **Compaction trigger (`compactTriggerAuto`, `compactTriggerTokens`)**: an independent absolute token count. Auto (`compactTriggerAuto: true`, no manual value) derives `G = wallGuard(W, O)`, `R = max(ceil(0.15×W), min(16384, ceil(0.25×W)), O+G)`, `T = W−R`, with `T ≤ W−O−G`. Manual sets `compactTriggerTokens` to a positive integer up to `W−O−G`. Window, output cap, budgets and trigger are separate; editing one never rewrites another. Impossible geometry or an out-of-range manual value is red and blocks save; a valid trigger under 50% of the context window is yellow-only and saves. The legacy `compactThresholdPct` (50..99) remains readable and converts to the same effective manual token it used before.
- **Compaction cap per call**: `min(window − trimmed prefill − 2048, max(floor, capRatio × trimmed prefill))`; `floor` is the larger of the compaction row's `maxTokens` and this server's output cap. Unsolvable geometry is refused before the call.
- **Summarize images (`summarize.images`)**: `keep` is the default and retains prefill images; `strip` replaces them with text placeholders (recommended when vision is offloaded to CPU). Profiles with an explicit saved `strip` keep it.
- **Keep recent reasoning (`summarize.keepTurns`)**: how many recent assistant turns keep full thinking logs; default 5, `0` strips all.
- **Tool result cap (`summarize.toolChars`)**: character cap on bulky tool outputs in summarized history; default 2000, `0` turns it off.
- **Summary cap ratio (`summarize.capRatio`)**: checkpoint-to-prefill ratio for the per-call summary cap; default 0.75, range 0.1..2. Patch/env only.

## Limitations

- **UI scope**: the tab is a profile list plus one shared card editor. Dialect, wire field routing, default effort, declared thinking ceiling, `includeUsage`, and `capRatio` are config/env knobs, not tab inputs. The legacy `lines` structure remains in the schema for older profiles; the tab ignores it and clears the `line` selector on a default save.
- **Usage-card provider label**: the Turn usage dialog prints the stored provider route id verbatim. This adapter keeps that id at `qwen38` for existing profile, preset and session compatibility, so requests show as `qwen38/<model>` even when the configured model belongs to another family. The route id is not the model identity; the configured model alias is what the adapter sends to the local server.
- **Vision token pricing on TabbyAPI / oMLX is not pinned**: token meters report image capacity as unknown on these dialects until their image-processor formulas are calibrated (requests still work; only the pre-flight capacity projection is affected).
- **Multimodal tool messages are a newer wire form**: tool messages carrying images use content arrays with `image_url` entries. A server that rejects the form answers with an HTTP error surfaced verbatim (never a silent drop).
- **Vision budget rejections self-heal**: NInfer 400 `media_budget_exceeded` maps to `CONTEXT_WINDOW_EXCEEDED`, so overflow recovery compacts and retries; repeated per-image budget failures surface as errors.
- **The preset seam is a web-surface feature**: headless profiles do not mount `agent-presets` rows; the provider route works on both surfaces.
- **Summarizer internals depend on the engine version**: the wire rules (thinking off, full output cap, no unsolvable run) are enforced here; engine internals are outside plugin control.

## Update

```sh
dsh plugin --profile web update dsh-local-qol
```

`github:` dependencies resolve to an exact commit. If the profile lockfile still pins the first-installed commit, edit the spec (newer `#tag`, or drop the fragment to track `main`) and re-run `pnpm install` in the profile directory. Updates never touch the declared preset or the settings section.

## Uninstall

1. `dsh plugin --profile web remove dsh-local-qol`
2. Restart `dsh web`; the `qwen38` preset declaration and its default ride the plugin's bundle patch, so both disappear with it.

Session history, transcripts, server configurations and inference engines are not state the plugin owns.

## Develop

```sh
pnpm install
pnpm test
pnpm run build:client   # rebuild lib/client.js after touching src/client*
```

Host half = plain ESM JavaScript with JSDoc; the browser half is built by `scripts/build-client.mjs` and shipped as the committed `lib/client.js`. The preset patch is `presets/local.patch.yml` (the `./presets/qwen38.patch.yml` export aliases the same file for older tooling; its preset id is `qwen38`, card name `Local mode`). Design details: [DESIGN.md](DESIGN.md).

## License

[MIT](LICENSE)

## 中文

给**本地或远程跑 OpenAI 兼容 LLM 服务**（Qwen3.8 / Qwen4、MiniMax-M3.1-Flash、DeepSeek、GLM 等）的人用的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）QoL 插件，零核心补丁、零 pi-ai 补丁文件。插件包名是 `dsh-local-qol`；部分插件目录站仍用旧仓库 slug `dsh-qwen38-local-qol`，目录改名之前徽标链接保持旧地址。

- **模型支持**：Qwen3.8-27B · Qwen3.8-Flash-Next · Qwen4-35B-A3B · MiniMax-M3.1-Flash · DeepSeek-V4.1-Flash · GLM-5.3-Flash
- **推理引擎**：任意说 OpenAI 兼容 `/v1` 的服务；专用 wire 方言支持 llama.cpp `llama-server`（basalt、Maya 等同协议栈）、NInfer、TabbyAPI（ExLlamaV3）与 oMLX（Apple Silicon MLX）。thinking 预算与工具字段按方言发送，服务器实现了就生效、没实现就忽略；已经过 basalt 与 Maya 生产实测。

## 安装

```sh
dsh plugin --profile web add github:Yunado/dsh-local-qol#v0.4.7
```

推荐钉 release tag（最新 tag 见 [Releases](https://github.com/Yunado/dsh-local-qol/releases)）；去掉 `#tag` 即跟随前沿线 `main`。

DSH Desktop（已在 0.3.0-rc.4 实测）：先启动一次 Desktop 初始化 `$DSH_HOME/profiles/desktop`，完全退出后，用 Desktop 自带管理的 `dsh` 命令装进该 profile（`dsh plugin --profile desktop add github:Yunado/dsh-local-qol#v0.4.7`），再重开 Desktop。

全新安装：装完后启动 `dsh web`。插件的 bundle patch **声明**了 **`qwen38`** agent preset（卡片名 `Local mode`，完整 roster + qol 压缩后端），未配置默认时把 profile 默认指向它，不在 boot 期间写盘生成任何东西。新会话自动使用。

已有 v0.3.x profile 升级：**先不要重启**。先停 `dsh web`，照下面 [从 v0.3.x 升级到 v0.4.x](#从-v03x-升级到-v04x) 做：装包；稳定 `qwen38` preset id 不变，所以普通 v0.3.x 旧会话不用改写；可选跑脚本只把很老的 `qwen38-qol`（或过渡版 v0.4.0 的 `local`）归一成 `qwen38`，最后再让 v0.4.7 加载。

## DSH 兼容性

| DSH 宿主 | 插件版本 | 状态 |
|---|---|---|
| 0.3.0-alpha.1 .. 0.3.x（`<0.4.0`；Node `^24.22.3` / `>=26.13.1`） | `#v0.4.7` | 当前线：命名本地 profile 作为 composer 模型别名、官方风格 本地模型 列表/编辑器、本地默认 preset 状态行、稳定 preset id `qwen38`（卡片名 `Local mode`）、0.3.0 世代标准名册、React 19 客户端运行时、对外只暴露 off/low/medium/high/max + 逐档预算与映射、修正 Qwen4/MiniMax 映射、摘要默认保留图片、工具结果尾部加权裁剪（2048/3072）。接口已在已发布 `dsh-v0.3.0-alpha.1` 与 `rc.1..rc.4` 上核对；运行实测 CLI 宿主 `dsh-v0.3.0-rc.2` 与 DSH Desktop `0.3.0-rc.4` 的 desktop profile |
| 0.2.2-alpha.2 - 0.2.2-rc.5 | `#v0.3.10` | 0.2.2 的最后一条（React 18 客户端运行时）；v0.3.3 及更老的 preset 在该宿主上挂载失败：上游把 `list_agents` 并入 control 主插件并删除了旧名册引用的 `@deepseek-ai/dsh-tool-subagent-control/list-agents` 导出 |
| 0.2.1-alpha.1 - 0.2.2-alpha.1（生产曾实跑 0.2.1-rc.2） | `#v0.3.3` | 实测通过（生产，0.2.1-alpha.1 与 0.2.1-rc.2）；更老的插件 tag 在该宿主上每轮必炸（上游移除了内置 `{{cwd}}` 提示词变量） |
| 0.2.0-rc.2 | `#v0.3.2` 或 `#v0.3.3` | 实测通过（生产）；v0.3.3 在其上只做减法，不要求宿主新功能 |
| 0.1.7-alpha.1 - 0.2.0-rc.1 | `#v0.3.3` | 应可用，同一批缝，未实测 |
| 0.1.6-alpha.2 及更早 | `#v0.2.0` | 支持线 |

`main` 已面向 0.3.0 宿主名册（`#v0.4.7`）；0.2.2 宿主请钉 `#v0.3.10`，更老的宿主钉 `#v0.2.0`。

## 从 v0.3.x 升级到 v0.4.x

v0.4.7 保持稳定的 `qwen38` preset id，只把卡片名改成 `Local mode`，所以现有 v0.3.x 聊天不需要改写 preset 继续可用。旧分线设置表单变成命名 profile 列表/编辑器，并加入多 profile 模型路由。必须先升宿主，迁移期间宿主保持停止。

1. **停掉 `dsh web`** 以及所有使用该 `DSH_HOME` 的进程，迁移会话时不能让宿主同时写。
2. **备份** profile（`cordis.patch.yml`、`package.json`、`pnpm-lock.yaml` 等）和 `$DSH_HOME/sessions`。迁移脚本还会另建带时间戳的会话备份。
3. **宿主兼容**：需要 DSH **0.3.0-alpha.1 或更新的 0.3.x 线（`<0.4.0`）**，Node `^24.22.3` 或 `>=26.13.1`；接口已在已发布 alpha.1 与 rc.1..rc.4 核对，运行实测 CLI `0.3.0-rc.2` 与 DSH Desktop `0.3.0-rc.4` 的 desktop profile。如果宿主是 0.2.2 线，继续用插件 `#v0.3.10`；v0.4.7 在那上面挂不起来。
4. **安装 v0.4 包**到 profile，但还不要启动 `dsh web`：

   ```sh
   cd <profile-dir>   # 通常是 ~/.dsh/profiles/web；Windows：%USERPROFILE%\.dsh\profiles\web
   npm pkg set 'dependencies.dsh-local-qol=github:Yunado/dsh-local-qol#v0.4.7'
   pnpm install
   ```

5. **默认 preset id 保持不动（或改回）**。v0.3.x profile 一般是：

   ```yaml
   - id: agent-preset-registry
     config:
       default: qwen38
       selectedDefault: qwen38
   ```

   两个值都保持 `qwen38`。若过渡版 v0.4.0 改成了 `local`，把两个值都改回 `qwen38`。provider/namespace id（`provider: qwen38`、设置 ns `qwen38`）不变。若 profile 没显式钉默认，插件 bundle patch 提供默认 `qwen38`。

6. **归一旧会话 id**（普通 v0.3.x profile 可选），宿主仍处于停止状态。`DSH_HOME` 不是默认 `~/.dsh` 时先设置它；脚本读取 `$DSH_HOME/sessions`，备份写到 `$DSH_HOME/session-preset-migration-backup/<时间戳>`：

   ```powershell
   # Windows PowerShell；用默认目录时可不设 DSH_HOME
   $env:DSH_HOME = "$env:USERPROFILE\.dsh"
   node "$env:USERPROFILE\.dsh\profiles\web\node_modules\dsh-local-qol\scripts\migrate-session-preset.mjs"
   ```

   ```sh
   # POSIX shell
   node ~/.dsh/profiles/web/node_modules/dsh-local-qol/scripts/migrate-session-preset.mjs
   ```

   可选参数 `[sessionsDir] [backupDir]`。脚本只改 session header 的 `agentPreset` 和 `agent-preset/selected` 事件，把很老的 `qwen38-qol`（或过渡版 v0.4.0 的 `local`）归一成 `qwen38`；provider id、model id 与请求体都不动，已经记 `qwen38` 的 session 字节不变。脚本处理 v3/v4 拼接 Zstandard 日志，保持 DSH 首帧只含 header 行和原始尾换行，逐文件备份、round-trip 校验、幂等，遇到 torn frame 改任何文件前就拒绝。它**不改**你的 profile 配置，第 5 步要单独做。
7. **启动 `dsh web`**。确认 Agent 预设页显示 `Local mode`（`qwen38`）为默认，设置 → 本地模型 打开配置列表且旧默认卡还在，旧会话能恢复。需要多配置就在列表里添加、编辑或删除。
8. **回滚**：停 `dsh web`，恢复备份的 profile 文件与会话备份，重钉旧插件 tag，重启。脚本的会话备份在 `<DSH_HOME>/session-preset-migration-backup/`。

![bundle patch 声明的 Local mode preset（Agent 预设页）](<docs/preset-cn-v040.png>)

> DSH 0.3.0 只本地化内置 preset 元数据；自定义 preset 的名字/描述是同一串固定文本，不随 locale 翻译。因此本 preset 用短名 `Local mode`，让卡片、session 和 composer 标签在任何语言下都放得下；描述固定为中英各一句的紧凑双语，并控制在宿主卡片的四行 clamp 内。两种界面显示同一串。

## 功能特性

- **一个 OpenAI 兼容 adapter，四种 wire 方言。** `llamacpp` 覆盖标准 llama-server 兼容栈；`ninfer`、`tabbyapi`、`omlx` 各自补上 effort/预算的方言位置。`effortField` 与 `budgetField` 分开路由 effort 名和预算数值。方言与路由字段是 config/env 项；设置页编辑建在这个单一 adapter 上的命名服务器配置。
- **可选的 session affinity 提示。** 普通聊天请求（`purpose` 未设置）以及带 sessionId 的 `auto-review` 请求会附加 `x-session-id`，值就是未经修改的原始 sessionId 字符串。压缩和会话标题调用，以及没有 sessionId 的请求不带它。这个可选提示供支持 `x-session-id` 的本地或网关后端使用：后端能识别时可据此保持会话亲和，不支持的后端忽略它。它不改 URL、请求 body、模型参数、其他 header 或流解析。
- **实验性评审器设置（需手动开启）。** 每个 profile 的 **高级设置** 里，**实验性评审器设置** 是一个仿照其他布尔项的右侧 Switch，默认**关闭**。关闭时两个字段完全隐藏，行为与 v0.4.5 逐字节一致。打开后显示字段，把 **评审器输出上限**（`reviewMaxTokens`，环境变量 `DSH_LOCAL_QOL_REVIEW_MAX_TOKENS`）初始为 `4096`，并自动把控件滚到可见区。该帽只限制 `auto-review` 请求的总输出 token 数，包含隐藏思考和最终 JSON；清空或填 `0` 解除帽子。**评审器推理档位**（`reviewEffort`，环境变量 `DSH_LOCAL_QOL_REVIEW_EFFORT`）默认短选项 `沿用`；可选 `inherit`、`off`、`low`、`medium`、`high`、`max`，只覆盖 `auto-review`，沿用本 profile 的普通 effort 映射与预算（`关闭` 关闭 reviewer thinking）。触到输出帽时 DSH fail closed（`AUTO_REVIEW_FAILED`，工具体不执行）；较低档位可能降低评审准确性。普通聊天、压缩、会话标题和 affinity 提示均不受影响。
- **effort 档位与思考预算上限。** 对外始终暴露 **off/low/medium/high/max**，默认 `medium`。**思考预算上限**开关（配置键 `effortControl`）只管逐档 reasoning budget：开 = 发送所选 effort 名与该档预算上限；关 = 仍发送所选 effort 名并保持 `enable_thinking: true`，只是不发 reasoning budget 上限，思考只受输出上限约束。压缩与标题等辅助调用始终强制 thinking off。逐档预算默认 **low 2048 / medium 4096 / high 8192 / max 16384**；默认输出上限 **32768**，正文预留护栏始终要求帽下留 **8192** token。旧 `xhigh` 是镜像 `max` 的隐藏别名。
- **自动映射，可手动覆盖。** 映射来自模型家族提示、`/v1/models` 元数据，以及从 HTTP 400 校验错误里解析出的支持列表（精确/最近更高/更低档规则），进程内记住，学到后原请求重试一次。手动 `thinkingLevelMap` 按档优先，在高级设置展开后的 **手动 Effort 映射** 内联分区里：关 = 自动；开 = 四档（`low/medium/high/max`）可改 wire 名。未改名的档位用浅灰占位符显示自己的原名（`low`/`medium`/`high`/`max`），模型提示只预填真正改名的档位；“上排是 DSH 显示的档位、下排是发给模型的发送名”的解释放在 `?` 提示里。
- **压缩后端与 token 触发点。** 摘要 prefill 先裁剪（只留近轮 reasoning、图片降占位或保留、工具结果按字数帽截断），摘要调用强制 thinking off，输出帽按裁剪后的 prefill 与上下文窗口逐次推导；两头都装不下的 prefill 在调用前带几何数字拒绝。自动压缩改为独立的**绝对 token 数**触发，不再用百分比滑杆去改输出上限。auto 按每个配置自己算：`R = max(ceil(15%×W), min(16384, ceil(25%×W)), O+G)`，`T = W − R`；W 是上下文窗口，O 是输出上限，G 是 wall guard。手动可钉 `1 ≤ T ≤ W−O−G`。改一个字段不会改另一个。只有几何无解（`O+G ≥ W`、预算预留超帽、手动 T 越界）才红字拒绝保存；能跑但低于上下文窗口 50% 的触发起黄条、仍可保存。压缩行由 `qwen38` preset（卡片名 Local mode）挂载。
- **尾部加权的工具结果裁剪。** `qwen38` preset 把 DSH 的确定性工具结果 pruner 配成 `thresholdChars: 8192`：只有文本内容超过这个 Unicode 码点阈值才缩短。超过阈值时保留开头 `headChars: 2048` 和结尾 `tailChars: 3072`，中间夹固定的 39 码点删除标记，总输出 5159 字符，与 stock `4096/1024` 总量相同。多出来的尾部额度保留更多测试结论、栈尾和退出原因，2048 字符的开头仍保留起始上下文。这只是 preset 配置（issue #10），不改普通聊天或压缩后端。
- **工具结果里的图片。** 嵌套在工具结果里的图片以多模态 tool 消息（`image_url` content 数组）上传；读不出的图退化为文本占位符。llama.cpp 系与 NInfer 的图片计价已钉。
- **流完整性校验。** 只有服务端给出 `finish_reason` 的流才算完整；中途断掉（含代理提前发 `[DONE]`）按 `PROVIDER_PROTOCOL_ERROR` 报错，不会把截断的回答、工具调用或摘要当作完成。正常 `stop` / `tool_calls` / `length` 结束与非流式路径不变。
- **工具清单变更提示。** 宿主发出的 developer 工具增删消息以事实性 system note（`Removed: …` / `Added: …`）提前上线，小模型不再盲重试已消失的工具（issue #9）。
- **命名本地配置与 Models 风格设置页。** `本地模型` 打开是配置列表：不可删除的旧版 **默认配置** 加自定义配置，每行有 编辑/删除，底部是整行 **添加本地配置**。编辑或添加打开共享控制卡：**服务器地址**、**模型**，然后 **高级设置** 放 API 密钥、上下文/输出帽、思考预算上限开关、内联思考预算与手动 Effort 映射，以及压缩控制。保存后回到列表。每个自定义配置是 composer 的 `Local LLM` 下可选模型别名；选中即把会话绑定到该别名，adapter 路由到该配置的服务器和 wire 模型，压缩按配置的精确 `modelPolicies` 生效。旧版默认保留原模型 id，老会话继续可用。页头下方新增状态行：可选读取 preset 名册，显示 `Local mode` 是否为当前默认 agent preset（绿点），其他 preset 为默认或 `Local mode` 未注册（黄点），读不到名册时中性灰点。

## 设置 tab

DSH 设置 → **本地模型**：

选中配置会在共享控制卡里展开；下图同时打开 **高级设置**、**手动触发点** 和 **手动指定发送名** 以展示控件：

![展开后的本地模型配置编辑卡，高级设置与两个手动开关已展开](<docs/tab-edit-cn-v040.png>)

- 打开时的配置列表每行是简洁卡片：标题、旧顶层配置的 **默认配置** 标签、base URL（节点地址）、**编辑**（官方 Models 风格的 28px 描边紧凑按钮）；自定义配置还有 **删除**（红色紧凑文字按钮）。默认配置不可删除；删除自定义配置先确认。
- 列表下方虚线 **+ 添加本地配置** 打开空白起步草稿；**编辑** 用共享控制卡打开选中配置：官方 Models 编辑器同款的 `--dsw-alias-bg-module-platform` 灰色底，顶部不再有返回链接。
- 控制卡主字段为 **服务器地址** 与 **模型**。模型 id 同时用作配置卡片名和选择器名，UI 保存会清空 `displayName`。默认配置保存顶层表单并清空旧 `line` 选择器；自定义配置把完整记录写到 `profiles.<稳定 id>`。
- **高级设置** 包含：
  - **API 密钥**：默认掩码显示，可点眼睛按钮显示；服务端不需要认证时留空，请求不发送 API 密钥。
  - **上下文窗口** 与 **输出上限**。
  - **思考预算上限**：位于窗口帽正下方的开关，只管逐档 reasoning budget 上限是否随请求发送。开 = 发送所选 effort 名与预算上限；关 = 仍发送所选 effort 名，思考保持开启且只受输出上限约束，并显示一行短提示。开关旁的 `?` 解释两种状态。
  - **思考预算**：上限开关打开时内联显示（无二级折叠），low/medium/high/max 四档数字帽。
  - **手动 Effort 映射**：内联且独立于预算上限开关。开关标签是 **手动指定发送名**。打开后未改名的档位用浅灰占位符显示自己的原名（`low`/`medium`/`high`/`max`），只有真正改名的档位才从模型提示预填。`?` 提示解释上排是 DSH 显示的档位、下排是发送名。
  - **实验性评审器设置**：与其他布尔开关同样的 Switch，默认关闭；关闭时两个字段完全隐藏。打开时会自动把新出现的字段滚到 sticky 保存/取消栏上方，并在没有已存正数帽时把 **评审器输出上限**初始为 `4096`。数字输入框不带 placeholder；清空或 `0` 解除输出帽，`?` 帮助说明输出帽、fail closed 行为以及为何低于 4096 留给 thinking 的余量太窄。正数只限制 `auto-review` 输出（含隐藏思考与最终 JSON）。**评审器推理档位** 是短六选项下拉：`沿用`（默认）/ `关闭` / `Low` / `Medium` / `High` / `Max`；`关闭` 禁用 reviewer thinking，其他档位用本配置映射与预算覆盖 reviewer effort。Switch 关闭时保存会清掉两项覆盖。两项都不改普通聊天。
  - **压缩触发点**：独立的绝对 token 触发。界面是一行只读状态，例如 `85% · ~891.3K / 1M`（占窗口百分比 · 近似触发 token / 上下文窗口）；不到 1M 用 K，达到或超过 1M 改用 M。开关没有可见文字标签；打开后 token 滑杆可调，状态随滑杆实时更新，滑杆右侧不再另放百分比；此时同一状态行右侧才显示 **滑杆上限 N tokens**（`W−O−G`），auto 时隐藏。auto 按当前配置的上下文窗口和输出上限计算（`R = max(ceil(15%W), min(16384, ceil(25%W)), O+G)`，`T = W−R`）。15% 是从 OpenCode 借来的默认余量，不是硬性数学下限；1M 窗口配 125,829 输出帽时 `O+G` 本身已占约 15%，两条规则几乎重合。`?` 说明里写明这些。范围 `1..W−O−G`；几何无解红字不能保存；能跑但低于 50% 上下文窗口的触发只上黄条、仍能保存。
  - **摘要保留图片**：开关，默认开；关 = 图片换文本占位符（视觉模型卸载到 CPU 时推荐）。
  - **保留近期思考** 与 **工具结果上限**。前者的 `?` 说明：摘要预填充只保留这些最近助手轮的思考内容；可见回答和工具调用不受影响；`0` = 关，全部不保留。
- **底部操作栏**：灰色编辑卡内底部是官方 Models 风格 sticky footer：左边 **取消**（描边按钮）丢弃草稿回列表；右边 **保存**（主按钮）提交选中配置并回列表显示已保存提示。默认配置保留原模型 id；自定义配置走生成的稳定别名。删除自定义配置只移除它的 `profiles.<id>` 条目；绑定该别名的会话需要另选模型。旧分线 `lines` 块被忽略，默认配置保存还会清空遗留 `line` 选择器。

设置页未展示的 config-only 项：`dialect`、`effortField`、`budgetField`、`defaultEffort`、`defaultThinkingBudget`、`displayName`、`includeUsage`、`summarize.capRatio`，以及遗留 `line`/`lines` 结构。用 profile patch 或（支持的那些）环境变量设置。自定义配置存在 `profiles` map（键是稳定路由 id）；从设置页新建的配置以 `llamacpp`、顶层 `reasoning_effort` 和 `reasoning_budget_tokens` 起步。

## 可调项

设置页是主入口；headless profile 与补丁/环境接受同样字段。按 id 定向的补丁替换整个 config，环境只覆盖补丁没写的字段。环境前缀是 `DSH_LOCAL_QOL_*`，旧 `DSH_QWEN38_*` 仍可读。

| 区域 | 字段（有环境变量支持的列出） | 默认 |
|---|---|---|
| 服务器 | `baseURL`、`model`、`displayName`、`apiKey`（`_BASE_URL` / `_MODEL` / `_DISPLAY_NAME` / `_API_KEY`） | 方言端口阶梯：`http://localhost:8080/v1`（llamacpp）、`8081`（ninfer）、`8082`（tabbyapi）、`8083`（omlx）；模型 `local-model`；显示名未设；无 API 密钥 |
| 命名配置 | `profiles.<id>`（dict，键是稳定路由别名；设置页的添加/编辑/删除管理） | `{}`；旧版默认仍是上面的顶层字段 |
| 方言与路由 | `dialect`（`_DIALECT`）、`effortField`（`_EFFORT_FIELD`）、`budgetField`（`_BUDGET_FIELD`） | `llamacpp`；effort 字段未指定时 llamacpp 回退 `kwargs`、其余 `top`（随包 patch 设 `top`）；预算字段 `reasoning_budget_tokens`，omlx 为 `thinking_budget` |
| 窗口 | `contextWindow`（`_CONTEXT_WINDOW`）、`maxTokens`（`_MAX_TOKENS`） | `131072`、`32768`（所有方言） |
| Thinking 预算 | `thinkingBudgets`（仅配置） | `{ low: 2048, medium: 4096, high: 8192, xhigh: 16384, max: 16384 }`；旧的 low/medium/xhigh 三档配置把旧顶档 xhigh 展开到 high/max |
| 推理与预算 | `defaultEffort`（`_DEFAULT_EFFORT`）、`effortControl`（仅配置）、`defaultThinkingBudget`（仅配置）、`thinkingLevelMap`（仅配置）、`includeUsage`（仅配置） | `medium`、`true`、`16384`、`{}`、`true` |
| 实验性 reviewer | `reviewMaxTokens`（`_REVIEW_MAX_TOKENS`）、`reviewEffort`（`_REVIEW_EFFORT`） | 解析默认：输出帽未设/关闭，档位 `inherit`；UI Switch 打开时若无正数帽则初始为 `4096`。输出帽接受 `0` 或正整数；档位接受 `inherit`、`off`、`low`、`medium`、`high`、`max` |
| Prefill 裁剪 | `summarize.images`、`summarize.keepTurns`、`summarize.toolChars`、`summarize.capRatio`（`_SUMMARIZE_IMAGES`、`_SUMMARIZE_KEEP_TURNS`、`_SUMMARIZE_TOOL_CHARS`、`_SUMMARIZE_CAP_RATIO`） | `keep`、`5`、`2000`、`0.75` |
| 压缩触发 | `compactTriggerAuto`、`compactTriggerTokens`（设置页；patch 也可写两字段），兼容读旧 `compactThresholdPct` | auto：`R=max(ceil(15%W), min(16384, ceil(25%W)), O+G)`、`T=W−R`；手动 `1..W−O−G`；旧百分比 50..99 保留为等价手动 token |
| 工具结果裁剪（preset） | `thresholdChars`、`headChars`、`tailChars`（`preset-local` 压缩组里 `tool-result-pruner`，不是本插件的 Config/env 字段） | `8192`、`2048`、`3072`；超阈值文本 = 头 + 39 码点 marker + 尾 = `5159` 码点 |

### 设置项与字段说明

#### 1. 服务器连接

- **服务器地址（`baseURL`）**：OpenAI 兼容 API 地址，通常以 `/v1` 结尾。四个方言槽位的默认端口互不撞车：llama.cpp 8080、NInfer 8081、TabbyAPI 8082、oMLX 8083。地址不以 `/v1` 结尾时，设置页显示不阻断保存的行内提醒；仍可保存自定义路径，请求按所填地址原样发送。
- **模型（`model`）**：服务端的模型标识或别名（如 `DeepSeek-V4.1-Flash` 或 `Qwen3.8-27B-MLX-8bit`），同时用作配置卡片与选择器名。
- **API 密钥（`apiKey`）**：可选 bearer token。UI 输入默认掩码；留空时若设了 `DSH_LOCAL_QOL_API_KEY` 就用它，否则不发认证头。
- **显示名称（`displayName`）**：仅 config/env；设置页保存清空，界面直接用模型 id。
- **方言（`dialect`）**：`llamacpp`、`ninfer`、`tabbyapi`、`omlx`，决定 effort/预算的默认 wire 位置；`effortField`（`top` / `kwargs` / `both`）与 `budgetField`（`reasoning_budget_tokens` / `thinking_budget` / `none`）按请求覆盖位置。
- **思考预算键**：`thinkingBudgets` 暴露键是 `low`、`medium`、`high`、`max`，另有隐藏 `xhigh` 别名；缺的高档用内置默认补；旧的三档 `xhigh` 顶档配置会展开到 `high` 与 `max`。

#### 2. 窗口、effort 与预算

- **上下文窗口（`contextWindow`）**：prompt + response 总容量，DSH 用它做压力压缩与上下文计量。
- **输出上限（`maxTokens`）**：单轮最多生成多少 token；thinking 与可见回答共用。思考预算随正常请求发送时（`effortControl !== false` 且 `budgetField !== 'none'`），每档预算与 `defaultThinkingBudget` 必须在帽下至少留 8192 token；保存与服务端校验共用此规则并拒绝违规组合。关闭预算帽或设 `budgetField: 'none'` 时，休眠预算不发送，也不拦保存。
- **思考预算上限（`effortControl`）**：默认 `true`。档位选择器始终暴露。开 = 发送所选映射 effort 名和该档 reasoning budget 上限；关 = 仍发送所选 effort 名与 `enable_thinking: true`，但不发 budget 上限，思考只受输出上限约束；压缩/标题辅助调用始终强制 thinking off。
- **思考预算（`thinkingBudgets`）**：默认 low 2048 / medium 4096 / high 8192 / max 16384。
- **默认档位（`defaultEffort`）**：默认 `medium`；off/low/medium/high/max（旧 xhigh 归 max）。仅 config/env，因为逐轮档位由 composer 选。
- **默认思考预算（`defaultThinkingBudget`）**：申报的服务端 thinking 上限，计入预算空间护栏；仅配置，不上线。
- **手动 Effort 映射（`thinkingLevelMap`）**：稀疏的档位到 wire 名覆盖，预算上限开关关闭时仍生效；只改实际发送的 effort 名，上限开着时思考预算仍取所选档位自己的预算。空项 = 自动映射。UI 显式写全部暴露键（可空）以清掉旧覆盖。

#### 3. 历史压缩与裁剪

自动压力压缩在上下文快满时把旧历史压成摘要：

- **压缩触发点（`compactTriggerAuto`、`compactTriggerTokens`）**：独立的绝对 token 数。auto（`compactTriggerAuto: true` 且无手动值）推导 `G = wallGuard(W, O)`、`R = max(ceil(0.15×W), min(16384, ceil(0.25×W)), O+G)`、`T = W−R`，且 `T ≤ W−O−G`。手动用 `compactTriggerTokens` 填正数，最大 `W−O−G`。窗口、输出上限、预算和触发点互相独立，改一个不重写其他字段。几何无解或手动越界红字拒绝保存；低于上下文窗口 50% 但有效的触发只上黄条、允许保存。旧 `compactThresholdPct`（50..99）仍可读，并换算成它当年实际生效的等价手动 token。
- **逐次摘要帽**：`min(window − 裁剪后 prefill − 2048, max(floor, capRatio × 裁剪后 prefill))`；`floor` = 压缩行的 `maxTokens` 与该服务器输出上限中较大者。几何无解的 prefill 在调用前拒绝。
- **摘要保留图片（`summarize.images`）**：`keep` 是默认值，保留预填充图片；`strip` 把图片换文本占位符（视觉模型卸载到 CPU 时推荐）。已显式保存 `strip` 的 profile 保持不变。
- **保留近期思考（`summarize.keepTurns`）**：摘要预填充只保留最近多少轮助手消息里的 thinking 块（可见回答、工具调用不动）；默认 5，`0` = 全剥。
- **工具输出截断（`summarize.toolChars`）**：压缩历史里单次工具输出的字符帽；默认 2000，`0` = 关。
- **摘要帽比例（`summarize.capRatio`）**：逐次推导摘要输出帽时按 checkpoint-to-prefill 预留；默认 0.75，范围 0.1..2。仅 patch/env。

## 已知限制

- **UI 范围**：设置页是配置列表加一张共享编辑卡。方言、wire 字段路由、默认档位、申报思考上限、`includeUsage` 与 `capRatio` 都是 config/env 项，不是页内输入。旧 `lines` 结构留在 schema 里兼容旧 profile；设置页忽略它，默认配置保存时清空 `line` 选择器。
- **用量卡片的提供方标签**：“本轮用量”直接打印消息记录里的 provider route id。为保持现有 profile、preset 与会话兼容，本适配器把 route id 保留为 `qwen38`，因此即使配置的模型属于其他家族，也会显示 `qwen38/<model>`。这个 id 不是模型身份，也不影响实际路由；发给本地服务器的仍是配置的模型别名。
- **TabbyAPI / oMLX 线的视觉 token 数未钉**：这些线上 token meter 报图片容量未知（请求本身正常，只影响预检容量投影）。
- **多模态 tool 消息是较新的 wire 形式**：带图的 tool 消息用含 `image_url` 的 content 数组。拒绝这种形式的服务器会返回 HTTP 错误并原样上抛（绝不静默丢图）。
- **视觉预算拒绝可自愈**：NInfer 400 `media_budget_exceeded` 映射为 `CONTEXT_WINDOW_EXCEEDED`，溢出恢复会压缩并重试；单图反复超预算才作为错误上抛。
- **preset 接缝是 web 面功能**：headless profile 不挂 `agent-presets` 行；provider 路由两面都工作。
- **摘要器内部行为依赖引擎版本**：wire 层规则（thinking off、完整输出帽、拒绝无解运行）由本插件保证；引擎内部行为不在插件控制之内。

## 更新

```sh
dsh plugin --profile web update dsh-local-qol
```

`github:` 依赖按精确 commit 解析。若 profile 锁文件仍钉在首次安装时的 commit，改 spec（更新的 `#tag`，或去掉 fragment 跟随 `main`）后在 profile 目录重跑 `pnpm install`。更新不触碰声明的 preset 与设置节。

## 卸载

1. `dsh plugin --profile web remove dsh-local-qol`
2. 重启 `dsh web`；`qwen38` preset 声明与默认都挂在插件的 bundle patch 上，随插件一起消失。

会话历史、transcript、服务器配置与推理引擎都不是插件持有的状态。

## 开发

```sh
pnpm install
pnpm test
pnpm run build:client   # 改完 src/client* 后重建 lib/client.js
```

宿主半边 = 带 JSDoc 的裸 ESM JavaScript；浏览器半边由 `scripts/build-client.mjs` 构建并以已提交的 `lib/client.js` 出货。preset patch 是 `presets/local.patch.yml`（`./presets/qwen38.patch.yml` 导出别名指向同一文件，兼容旧工具；preset id 是 `qwen38`，卡片名 `Local mode`）。设计细节：[DESIGN.md](DESIGN.md)。

## 许可

[MIT](LICENSE)
