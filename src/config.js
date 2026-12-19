/**
 * Plugin configuration resolution: patch row first, then `DSH_LOCAL_QOL_*`
 * environment variables (legacy `DSH_QWEN38_*` names still read), then
 * built-in defaults. The defaults aim low (128K starter geometry any local
 * server can host) and put the four dialects on their own default ports
 * (ladder 8080 / 8081 / 8082 / 8083).
 *
 * @module dsh-local-qol/config
 */

import { isVolatile } from '@deepseek-ai/cosmokit'

/**
 * Unwrap the parsed plugin Config for plain reads. On 0.2.0 hosts every
 * `.volatile()` leaf arrives as a live reference object (`{ get() }`, updated
 * in place by hot settings commits), not a primitive - reading one directly
 * stringifies to `[object Object]`. This is the official `plainOptions`
 * recipe (llm-deepseek/config.ts), applied recursively because the plugin
 * marks its nested line-block and budgets leaves volatile too.
 * @param value - a parsed config value (may be a volatile ref).
 * @returns the plain value; refs resolved through their live `get()`.
 */
export function plainConfig(value) {
  if (isVolatile(value)) return value.get()
  if (Array.isArray(value)) return value.map((item) => plainConfig(item))
  if (value !== null && typeof value === 'object'
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plainConfig(item)]))
  }
  return value
}

/**
 * NInfer dialect default server address: 8081, the second slot of the
 * fresh-install port ladder (llama.cpp 8080, NInfer 8081, TabbyAPI 8082, oMLX
 * 8083). Override with `baseURL` or `DSH_LOCAL_QOL_BASE_URL`.
 */
export const DEFAULT_BASE_URL = 'http://localhost:8081/v1'

/** NInfer dialect default model id: the neutral name, no quant suffix. */
export const DEFAULT_MODEL = 'local-model'

/** llama.cpp dialect default server address: the standard llama-server port. */
export const DEFAULT_LLAMA_BASE_URL = 'http://localhost:8080/v1'

/** llama.cpp dialect default model id: the neutral name. */
export const DEFAULT_LLAMA_MODEL = 'local-model'

/** The single provider route id this plugin registers unless configured otherwise. Kept as `qwen38` so existing profiles, sessions and default-model rows keep resolving. */
export const DEFAULT_PROVIDER = 'qwen38'

/** Experimental reviewer overrides: inherit leaves the caller's effort untouched. */
export const REVIEW_EFFORTS = Object.freeze(['inherit', 'off', 'low', 'medium', 'high', 'max'])

/**
 * Server dialects: `llamacpp` = standard OpenAI-compatible llama-server family
 * (effort defaults to `chat_template_kwargs.reasoning_effort`; budget
 * `reasoning_budget_tokens`); `ninfer` = NInfer server (top-level fields);
 * `tabbyapi` = TabbyAPI ExLlamaV3 server; `omlx` = Apple Silicon MLX server
 * (native top-level `thinking_budget`). Explicit `effortField` / `budgetField`
 * override the placement, so the same adapter serves any compatible stack.
 */
export const DIALECT_NINFER = 'ninfer'
export const DIALECT_LLAMACPP = 'llamacpp'
export const DIALECT_TABBYAPI = 'tabbyapi'
export const DIALECT_OMLX = 'omlx'

/**
 * Every declared server dialect, in settings-tab order (the line selector
 * iterates this list).
 */
export const DIALECTS = Object.freeze([DIALECT_LLAMACPP, DIALECT_NINFER, DIALECT_TABBYAPI, DIALECT_OMLX])

/** Shared context window of the fresh-install defaults (128K). A server's real
 *  context is an operator fact; defaults aim low and users raise them. */
export const DEFAULT_CONTEXT_WINDOW = 131072

/** Output cap for the fresh-install defaults; leaves room for the top thinking
 *  budget plus the 8192-token visible-answer reserve. */
export const DEFAULT_MAX_TOKENS = 32768

/** TabbyAPI dialect defaults (port 8082). */
export const DEFAULT_TABBYAPI_BASE_URL = 'http://localhost:8082/v1'
export const DEFAULT_TABBYAPI_MODEL = 'local-model'
export const DEFAULT_TABBYAPI_CONTEXT_WINDOW = 131072
export const DEFAULT_TABBYAPI_MAX_TOKENS = 32768

/** oMLX dialect defaults (port 8083; raise the server's own settings to match). */
export const DEFAULT_OMLX_BASE_URL = 'http://localhost:8083/v1'
export const DEFAULT_OMLX_MODEL = 'local-model'
export const DEFAULT_OMLX_CONTEXT_WINDOW = 131072
export const DEFAULT_OMLX_MAX_TOKENS = 32768

/** Per-effort hard thinking budgets of the fresh-install defaults (small and
 *  consistent across all lines; each stays well under the default output cap). */
export const STANDARD_EFFORTS = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max'])

/** Per-effort hard thinking budgets of the fresh-install defaults (small and
 *  consistent across all lines; each stays under the default output cap even
 *  with the 8192-token answer reserve). */
export const DEFAULT_THINKING_BUDGETS = Object.freeze({
  low: 2048,
  medium: 4096,
  high: 8192,
  xhigh: 16384,
  max: 16384,
})

/**
 * Read one non-empty string setting, preferring the patch row over the
 * environment. An empty or whitespace-only value counts as unset.
 * @param value - the configured value.
 * @param envValue - the environment fallback.
 * @param fallback - the built-in default.
 * @returns the resolved setting.
 */
function setting(value, envValue, fallback) {
  for (const candidate of [value, envValue]) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate.trim()
  }
  return fallback
}

/**
 * Read one positive-integer setting, preferring the patch row over the
 * environment. Non-integer or non-positive values fall through to the next
 * candidate; all of them failing falls back to the built-in default.
 * @param value - the configured value.
 * @param envValue - the environment fallback.
 * @param fallback - the built-in default.
 * @returns the resolved integer.
 */
function intSetting(value, envValue, fallback) {
  for (const candidate of [value, envValue]) {
    if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate > 0) return candidate
    if (typeof candidate === 'string' && /^\d+$/.test(candidate.trim())) {
      const parsed = Number.parseInt(candidate.trim(), 10)
      if (parsed > 0) return parsed
    }
  }
  return fallback
}

/**
 * Read the per-effort thinking-budget map. Each entry must be a positive
 * integer; malformed entries are dropped so one bad key cannot poison the map.
 * @param value - the configured map.
 * @param fallback - the built-in default map.
 * @returns a new map with only the valid entries, or the fallback when nothing valid remains.
 */
function budgetMap(value, fallback) {
  const out = { ...fallback }
  if (value === undefined || value === null || typeof value !== 'object') return out
  const raw = {}
  for (const [effort, budget] of Object.entries(value)) {
    if (typeof budget === 'number' && Number.isInteger(budget) && budget > 0) raw[effort] = budget
  }
  // Legacy migration: pre-v0.4 profiles carry low/medium/xhigh where xhigh was
  // the TOP tier. The standardized ladder adds high and max around xhigh, so a
  // top-only xhigh expands upward: high and max inherit its budget when their
  // own keys are absent. xhigh itself keeps its stored value (new intermediate).
  const legacyTop = raw.xhigh !== undefined && raw.max === undefined
  if (raw.low !== undefined) out.low = raw.low
  if (raw.medium !== undefined) out.medium = raw.medium
  if (raw.high !== undefined) out.high = raw.high
  else if (legacyTop) out.high = raw.xhigh
  if (raw.xhigh !== undefined) out.xhigh = raw.xhigh
  if (raw.max !== undefined) out.max = raw.max
  else if (legacyTop) out.max = raw.xhigh
  return out
}

/**
 * Resolve plugin configuration. Note that an id-targeted cordis patch
 * replaces the whole config object, so the environment fallbacks apply to
 * whichever fields that patch leaves out.
 * @param config - the plugin config supplied by the bundle patch or overlay.
 * @param env - environment to read; defaults to `process.env`.
 * @returns the resolved provider configuration.
 */
export function resolveConfig(config = {}, env = process.env) {
  // 0.2.0 hosts hand the plugin volatile leaf refs; normalize once for every
  // downstream read (tests pass plain objects, which pass through untouched).
  config = plainConfig(config)
  // Env reads prefer DSH_LOCAL_QOL_*; the legacy DSH_QWEN38_* names stay readable.
  const envRead = (name) => env['DSH_LOCAL_QOL_' + name] ?? env['DSH_QWEN38_' + name]
  // Line-selector form (the profile-config store): a non-empty `line` names
  // one per-dialect block and its knobs become the active ones (dialect forced
  // to the block), so switching lines in the settings form is a single field
  // edit. An empty/absent `line` keeps the legacy flat form authoritative (the
  // shipped patch row only carries top-level fields) - a byte-compatible base.
  if (typeof config.line === 'string' && config.line.trim() !== '') {
    const block = config.lines?.[config.line.trim()]
    if (block !== undefined && block !== null && typeof block === 'object') {
      const topMap = config.thinkingLevelMap
      config = { ...config, ...block, dialect: config.line.trim() }
      // A line's own effort map wins when it carries entries; an empty (or
      // absent) per-line map keeps the legacy top-level map authoritative.
      const blockMap = config.thinkingLevelMap
      if (blockMap === undefined || blockMap === null || Object.keys(blockMap).length === 0) config.thinkingLevelMap = topMap
    }
  }
  const dialect = setting(config.dialect, envRead('DIALECT'), DIALECT_LLAMACPP)
  if (DIALECTS.includes(dialect) === false) {
    throw new Error(`dsh-local-qol: dialect must be one of ${DIALECTS.map((d) => `"${d}"`).join(', ')}, got "${dialect}"`)
  }
  // Field routing: generic OpenAI-compatible servers differ only in WHICH
  // request field carries the effort / budget. These replace the dialect as
  // the knob the UI edits; a config without them falls back to the dialect's
  // historical placement (byte-compatible with older saved profiles).
  const EFFORT_FIELDS = ['top', 'kwargs', 'both']
  const BUDGET_FIELDS = ['reasoning_budget_tokens', 'thinking_budget', 'none']
  const explicitEffortField = setting(config.effortField, envRead('EFFORT_FIELD'), undefined)
  if (explicitEffortField !== undefined && !EFFORT_FIELDS.includes(explicitEffortField)) {
    throw new Error(`dsh-local-qol: effortField must be one of ${EFFORT_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${explicitEffortField}"`)
  }
  const explicitBudgetField = setting(config.budgetField, envRead('BUDGET_FIELD'), undefined)
  if (explicitBudgetField !== undefined && !BUDGET_FIELDS.includes(explicitBudgetField)) {
    throw new Error(`dsh-local-qol: budgetField must be one of ${BUDGET_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${explicitBudgetField}"`)
  }
  const effortField = explicitEffortField ?? (dialect === DIALECT_LLAMACPP ? 'kwargs' : 'top')
  const budgetField = explicitBudgetField ?? (dialect === DIALECT_OMLX ? 'thinking_budget' : 'reasoning_budget_tokens')
  // The window defaults follow the dialect: each server line has its own
  // context capacity (the 224K lines vs the 256K ExLlamaV3 line vs the 64K oMLX line),
  // and the output cap keeps the line's narrow-band floor arithmetic.
  const contextWindowDefault = dialect === DIALECT_TABBYAPI ? DEFAULT_TABBYAPI_CONTEXT_WINDOW : dialect === DIALECT_OMLX ? DEFAULT_OMLX_CONTEXT_WINDOW : DEFAULT_CONTEXT_WINDOW
  const maxTokensDefault = dialect === DIALECT_TABBYAPI ? DEFAULT_TABBYAPI_MAX_TOKENS : dialect === DIALECT_OMLX ? DEFAULT_OMLX_MAX_TOKENS : DEFAULT_MAX_TOKENS
  const provider = Array.isArray(config.provider)
    ? config.provider.map((route) => String(route).trim()).filter((route) => route !== '')
    : [DEFAULT_PROVIDER]
  // Experimental reviewer overrides. Absence means v0.4.5's inherited effort
  // and uncapped request body. A positive cap bounds generated tokens for
  // auto-review calls only; `0`/invalid disables it. `inherit` never overrides.
  const reviewMaxTokens = intSetting(config.reviewMaxTokens, envRead('REVIEW_MAX_TOKENS'), undefined)
  const reviewEffort = setting(config.reviewEffort, envRead('REVIEW_EFFORT'), 'inherit').toLowerCase()
  if (!REVIEW_EFFORTS.includes(reviewEffort)) {
    throw new Error(`dsh-local-qol: reviewEffort must be one of ${REVIEW_EFFORTS.map((effort) => `"${effort}"`).join(', ')}, got "${reviewEffort}"`)
  }

  const contextWindow = intSetting(config.contextWindow, envRead('CONTEXT_WINDOW'), contextWindowDefault)
  const maxTokens = intSetting(config.maxTokens, envRead('MAX_TOKENS'), maxTokensDefault)
  const thinkingBudgets = budgetMap(config.thinkingBudgets, DEFAULT_THINKING_BUDGETS)
  const rawDefaultEffort = setting(config.defaultEffort, envRead('DEFAULT_EFFORT'), 'medium')
  // The exposed ladder is off/low/medium/high/max: the old six-tier top word
  // xhigh rides as an alias of max (legacy config/env still resolves safely).
  const defaultEffort = rawDefaultEffort === 'xhigh' ? 'max' : rawDefaultEffort
  if (defaultEffort !== 'off' && thinkingBudgets[defaultEffort] === undefined) {
    throw new Error(`dsh-local-qol: defaultEffort "${defaultEffort}" is not a declared effort ("off" + thinkingBudgets keys)`)
  }

  const resolved = {
    // The base-url default follows the dialect: every line owns its slot in
    // the fresh-install port ladder (llama.cpp 8080, NInfer 8081, TabbyAPI
    // 8082, oMLX 8083), so no two lines collide on one port out of the box.
    baseURL: setting(config.baseURL, envRead('BASE_URL'), dialect === DIALECT_TABBYAPI ? DEFAULT_TABBYAPI_BASE_URL : dialect === DIALECT_OMLX ? DEFAULT_OMLX_BASE_URL : dialect === DIALECT_NINFER ? DEFAULT_BASE_URL : DEFAULT_LLAMA_BASE_URL),
    // The model default follows the dialect (the 224K lines share the neutral
    // line name; the ExLlamaV3 and oMLX lines name their local artifacts).
    model: setting(config.model, envRead('MODEL'), dialect === DIALECT_TABBYAPI ? DEFAULT_TABBYAPI_MODEL : dialect === DIALECT_OMLX ? DEFAULT_OMLX_MODEL : dialect === DIALECT_NINFER ? DEFAULT_MODEL : DEFAULT_LLAMA_MODEL),
    /**
     * Human-readable selector name for the model entry. The wire model id is
     * an artifact alias (e.g. the server's quantized file name); the display
     * name is what the GUI selector shows. Unset falls back to the model id.
     */
    displayName: setting(config.displayName, envRead('DISPLAY_NAME'), undefined),
    apiKey: setting(config.apiKey, envRead('API_KEY') || env.OMLX_API_KEY, undefined),
    dialect,
    effortField,
    budgetField,
    // Switch for the per-tier reasoning budget cap. False omits only the cap:
    // a normal request still sends the selected effort name and keeps thinking
    // enabled, bounded only by the output cap. Auxiliary calls still force
    // thinking off for compaction/title work.
    effortControl: config.effortControl !== false,
    contextWindow,
    maxTokens,
    thinkingBudgets,
    /**
     * The selectable effort materialized into requests that omit one, and the
     * selector fallback. Declaring it suppresses the core selector's
     * "Default" row (which is redundant with `off` on this line).
     */
    defaultEffort,
    thinkingLevelMap: (() => {
      const raw = config.thinkingLevelMap && typeof config.thinkingLevelMap === 'object'
        ? Object.fromEntries(Object.entries(config.thinkingLevelMap).filter((entry) => typeof entry[1] === 'string' && entry[1].trim() !== ''))
        : {}
      // Legacy top-only maps (low/medium/xhigh) copy their top-tier xhigh alias
      // onto the new max slot; high stays unset and passes `high` through,
      // which DeepSeek/Qwen4 accept natively and Qwen3.8 maps server-side.
      if (raw.max === undefined && raw.xhigh !== undefined) raw.max = raw.xhigh
      return raw
    })(),
    /**
     * Ask the server to report usage in the final stream frame. On by default
     * for both dialects: the context-pressure projection (the session's
     * context meter) and the per-turn reasoning-token display both read the
     * server-reported usage. Verified 2026-09 against NInfer 0.5.0 (accepts
     * `stream_options.include_usage` and reports `usage`, including
     * `completion_tokens_details.reasoning_tokens`); llama-server honors it.
     */
    includeUsage: typeof config.includeUsage === 'boolean'
      ? config.includeUsage
      : true,
    provider: provider.length > 0 ? provider : [DEFAULT_PROVIDER],
    reviewMaxTokens,
    reviewEffort,
  }
  // Named local-server profiles. The default profile is always the legacy
  // top-level server above so existing sessions keep their model id. Each
  // custom block resolves exactly like a top-level server; the object key is
  // its stable routing id and `id` is repeated for the adapter's lookup.
  const profiles = {}
  if (config.profiles !== null && typeof config.profiles === 'object' && !Array.isArray(config.profiles)) {
    for (const [id, raw] of Object.entries(config.profiles)) {
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) continue
      const single = resolveSingleProfile(raw, env)
      profiles[id] = { ...single, id }
    }
  }
  return { ...resolved, profiles }
}

/**
 * Resolve one custom profile block without letting it inherit the top-level
 * legacy line-selector structure or recursively re-enter profile resolution.
 * @param raw - one profile object from `config.profiles`.
 * @param env - environment fallback map.
 * @returns the resolved profile config (the caller adds its routing id).
 */
function resolveSingleProfile(raw, env) {
  const { profiles: _profiles, line: _line, lines: _lines, ...rest } = raw
  return resolveConfig(rest, env)
}
