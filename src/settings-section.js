/**
 * The plugin's configuration schema.
 *
 * Two surfaces share one schema factory:
 *
 * - `Config` (exported const): the cordis Config of the plugin row. Since
 *   dsh 0.2.0 the profile's plugin-config store IS the settings surface -
 *   the host auto-generates the edit form from this schema and persists
 *   edits as a profile Cordis patch. Every user-facing leaf is declared
 *   `.volatile()`, so an edit commits into the running config reference and
 *   emits `loader/volatile-update` without remounting the fiber; the adapter
 *   re-reads its resolved view per request, so a saved change lands on the
 *   next wire call.
 * - `sectionSchema()`: the plain (non-volatile) base, kept for the resolve
 *   fallbacks, tests, and the legacy settings-namespace path pre-0.2.0.
 *
 * The `line` selector (empty = legacy flat form): the profile patch keeps
 * every server line's knobs side by side under `lines.<dialect>`; setting
 * `line` to a dialect makes that block the active one in one edit.
 *
 * @module dsh-local-qol/settings-section
 */
import Schema from '@deepseek-ai/schemastery'
import {
  DIALECTS,
  DIALECT_LLAMACPP,
  DIALECT_NINFER,
  DEFAULT_BASE_URL,
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_LLAMA_BASE_URL,
  DEFAULT_LLAMA_MODEL,
  DEFAULT_MAX_TOKENS,
  DEFAULT_MODEL,
  DEFAULT_OMLX_BASE_URL,
  DEFAULT_OMLX_CONTEXT_WINDOW,
  DEFAULT_OMLX_MAX_TOKENS,
  DEFAULT_OMLX_MODEL,
  DEFAULT_TABBYAPI_BASE_URL,
  DEFAULT_TABBYAPI_CONTEXT_WINDOW,
  DEFAULT_TABBYAPI_MAX_TOKENS,
  DEFAULT_TABBYAPI_MODEL,
  DEFAULT_THINKING_BUDGETS,
  REVIEW_EFFORTS,
} from './config.js'
import { DEFAULT_TRIM_KNOBS } from './prepare.js'
import { autoCompactTriggerTokens, wallGuardTokens } from './trigger.js'

/** The settings namespace this plugin owned pre-0.2.0 (kept for status text and tests). */
export const NS = 'local-qol'

/**
 * The answer's room the output-cap guard always keeps free: a thinking
 * budget may not crowd the visible response under this many tokens of the
 * cap (thinking and answers share it; the industry practice is to refuse the
 * configuration at the write, like the Anthropic API refuses
 * `budget_tokens >= max_tokens`). Mirrored by the settings tab's save gate
 * and slider room.
 */
export const TEXT_RESERVE_TOKENS = 8192

/**
 * The plugin row's live config reference, published by the entry fiber.
 *
 * Why a module mirror: the compaction backend is mounted in a preset fiber,
 * not this row's fiber, and the 0.2.0 host's `settings` service exposes only
 * describe/update/mutate (the pre-0.2.0 `settings.get(ns)` seam is gone) under
 * namespaces that are profile entry ids, not this module's NS. So the backend
 * cannot reach this row's live section through the context; the entry fiber's
 * own live config reference is the only route to `compactThresholdPct` and the
 * `summarize` knobs. It is stored still wrapped: readers resolve each volatile
 * leaf per read, so a hot commit is visible without republishing. One plugin
 * row per process; a fiber's disposal clears only its own reference.
 */
let liveConfig = undefined

/** Publish this row's live config reference (undefined clears the mirror). */
export function publishLiveConfig(config) { liveConfig = config }

/** The live config reference, or undefined when no row is mounted. */
export function liveConfigView() { return liveConfig }

/** Identity modifier for the plain schema variant. */
const plain = (schema) => schema
/** Volatile modifier: the leaf is hot-editable (no remount) in 0.2.0 hosts. */
const volatile = (schema) => schema.volatile()

/**
 * The per-dialect line block. Each server line (llama.cpp, NInfer, TabbyAPI) remembers
 * its own connection (`baseURL`/`model`/`displayName`) and its own window
 * numbers (`contextWindow`/`maxTokens`/`thinkingBudgets`): the context window
 * is a property of the line's server build (its `-c`, bounded by that line's
 * VRAM and quantization), not of the model - two lines of the same model may
 * legitimately carry different windows, and a shared window would
 * miscalibrate the compaction threshold of the smaller one. The top-level
 * `baseURL`/`model`/`displayName`/`contextWindow`/`maxTokens`/`thinkingBudgets`
 * plus `defaultThinkingBudget` and `summarize` stay authoritative at the top
 * level for the adapter and the compaction backend while `line` is empty (the
 * shipped patch rows use that flat form); `lines` is the per-dialect memory,
 * and the block named by `line` becomes the live one when it is set -
 * including the thinking budget (a property of the line's server build, e.g.
 * NInfer's `--default-thinking-budget`), the trim knobs and the compaction
 * trigger percent (per-line preferences; a line without one follows the
 * top-level value).
 */
function lineSchema(baseURL, model, contextWindow, maxTokens, budgets, mark) {
  return Schema.object({
    baseURL: mark(Schema.string()).default(baseURL),
    model: mark(Schema.string()).default(model),
    displayName: mark(Schema.string()).default(''),
    // This line's own server credential (empty = keyless). The top-level
    // `apiKey` mirrors the ACTIVE line and is what the adapter sends
    // (Authorization: Bearer).
    apiKey: mark(Schema.string()).default(''),
    contextWindow: mark(Schema.number()).default(contextWindow),
    maxTokens: mark(Schema.number()).default(maxTokens),
    thinkingBudgets: Schema.object({
      low: mark(Schema.number()).default(budgets.low),
      medium: mark(Schema.number()).default(budgets.medium),
      xhigh: mark(Schema.number()).default(budgets.xhigh),
    }),
    defaultThinkingBudget: mark(Schema.number()).default(DEFAULT_THINKING_BUDGETS.max),
    thinkingLevelMap: mark(Schema.dict(Schema.string())).default({}),
    summarize: Schema.object({
      images: mark(Schema.string()).default(DEFAULT_TRIM_KNOBS.images),
      keepTurns: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.keepTurns),
      toolChars: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.toolChars),
      capRatio: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.capRatio),
    }),
    // This line's own compaction trigger percent. Deliberately WITHOUT a
    // schema default: absent means "follow the top-level value", so a profile
    // upgraded from the single-global-pct era keeps its top-level percent on
    // every line until the user moves a slider there and parks a per-line
    // number. The settings tab writes the active line's percent on every save.
    compactThresholdPct: mark(Schema.number()),
    compactTriggerAuto: mark(Schema.boolean()),
    compactTriggerTokens: mark(Schema.number()),
  })
}

/**
 * Complete server-profile fields: the same local-server knobs as the legacy
 * top-level form, with stable defaults so a newly added profile parses whole.
 * The profile map itself is volatile as one value; its entries are ordinary
 * objects (settings mutate/unset work on the map key).
 */
function profileForm() {
  return Schema.object({
    displayName: Schema.string().default(''),
    baseURL: Schema.string().default(DEFAULT_LLAMA_BASE_URL),
    model: Schema.string().default(DEFAULT_LLAMA_MODEL),
    apiKey: Schema.string().default(''),
    dialect: Schema.string().default(DIALECT_LLAMACPP),
    effortField: Schema.string().default(''),
    budgetField: Schema.string().default(''),
    contextWindow: Schema.number().default(DEFAULT_CONTEXT_WINDOW),
    maxTokens: Schema.number().default(DEFAULT_MAX_TOKENS),
    thinkingBudgets: Schema.object({
      low: Schema.number().default(DEFAULT_THINKING_BUDGETS.low),
      medium: Schema.number().default(DEFAULT_THINKING_BUDGETS.medium),
      high: Schema.number().default(DEFAULT_THINKING_BUDGETS.high),
      xhigh: Schema.number().default(DEFAULT_THINKING_BUDGETS.xhigh),
      max: Schema.number().default(DEFAULT_THINKING_BUDGETS.max),
    }),
    defaultThinkingBudget: Schema.number().default(DEFAULT_THINKING_BUDGETS.max),
    defaultEffort: Schema.string().default('medium'),
    effortControl: Schema.boolean().default(true),
    thinkingLevelMap: Schema.dict(Schema.string()).default({}),
    includeUsage: Schema.boolean().default(true),
    reviewMaxTokens: Schema.number(),
    reviewEffort: Schema.string().default('inherit'),
    summarize: Schema.object({
      images: Schema.string().default(DEFAULT_TRIM_KNOBS.images),
      keepTurns: Schema.number().default(DEFAULT_TRIM_KNOBS.keepTurns),
      toolChars: Schema.number().default(DEFAULT_TRIM_KNOBS.toolChars),
      capRatio: Schema.number().default(DEFAULT_TRIM_KNOBS.capRatio),
    }),
    compactThresholdPct: Schema.number(),
    compactTriggerAuto: Schema.boolean(),
    compactTriggerTokens: Schema.number(),
  })
}

/**
 * Build one variant of the config schema.
 * @param mark - leaf modifier (`plain` or `volatile`).
 * @returns the schemastery object schema.
 */
function buildSchema(mark) {
  return Schema.object({
    // The line selector (empty = the flat top-level form below stays
    // authoritative; a dialect name activates that `lines` block wholesale).
    line: mark(Schema.string()).default(''),
    dialect: mark(Schema.string()).default(DIALECT_LLAMACPP),
    // Generic OpenAI-compatible wire routing: where the effort name and the
    // thinking-budget number ride. Empty = derive from the legacy dialect.
    effortField: mark(Schema.string()).default(''),
    budgetField: mark(Schema.string()).default(''),
    baseURL: mark(Schema.string()).default(DEFAULT_LLAMA_BASE_URL),
    model: mark(Schema.string()).default(DEFAULT_LLAMA_MODEL),
    displayName: mark(Schema.string()).default(''),
    lines: Schema.object({
      ninfer: lineSchema(DEFAULT_BASE_URL, DEFAULT_MODEL, DEFAULT_CONTEXT_WINDOW, DEFAULT_MAX_TOKENS, DEFAULT_THINKING_BUDGETS, mark),
      llamacpp: lineSchema(DEFAULT_LLAMA_BASE_URL, DEFAULT_LLAMA_MODEL, DEFAULT_CONTEXT_WINDOW, DEFAULT_MAX_TOKENS, DEFAULT_THINKING_BUDGETS, mark),
      tabbyapi: lineSchema(DEFAULT_TABBYAPI_BASE_URL, DEFAULT_TABBYAPI_MODEL, DEFAULT_TABBYAPI_CONTEXT_WINDOW, DEFAULT_TABBYAPI_MAX_TOKENS, DEFAULT_THINKING_BUDGETS, mark),
      omlx: lineSchema(DEFAULT_OMLX_BASE_URL, DEFAULT_OMLX_MODEL, DEFAULT_OMLX_CONTEXT_WINDOW, DEFAULT_OMLX_MAX_TOKENS, DEFAULT_THINKING_BUDGETS, mark),
    }),
    apiKey: mark(Schema.string()).default(''),
    // Named custom profiles, keyed by their stable model-routing id. The
    // default profile remains the legacy top-level form above, so existing
    // sessions continue to bind to their original model id.
    profiles: mark(Schema.dict(profileForm())).default({}),
    contextWindow: mark(Schema.number()).default(DEFAULT_CONTEXT_WINDOW),
    maxTokens: mark(Schema.number()).default(DEFAULT_MAX_TOKENS),
    thinkingBudgets: Schema.object({
      low: mark(Schema.number()).default(DEFAULT_THINKING_BUDGETS.low),
      medium: mark(Schema.number()).default(DEFAULT_THINKING_BUDGETS.medium),
      // No schema defaults for the new upper tiers: absence is meaningful for
      // migrating pre-v0.4 top-only xhigh profiles (budgetMap expands upward).
      high: mark(Schema.number()),
      xhigh: mark(Schema.number()),
      max: mark(Schema.number()),
    }),
    defaultThinkingBudget: mark(Schema.number()).default(DEFAULT_THINKING_BUDGETS.max),
    defaultEffort: mark(Schema.string()).default('medium'),
    effortControl: mark(Schema.boolean()).default(true),
    thinkingLevelMap: mark(Schema.dict(Schema.string())).default({}),
    includeUsage: mark(Schema.boolean()).default(true),
    reviewMaxTokens: mark(Schema.number()),
    reviewEffort: mark(Schema.string()).default('inherit'),
    summarize: Schema.object({
      images: mark(Schema.string()).default(DEFAULT_TRIM_KNOBS.images),
      keepTurns: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.keepTurns),
      toolChars: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.toolChars),
      capRatio: mark(Schema.number()).default(DEFAULT_TRIM_KNOBS.capRatio),
    }),
    // Where automatic pressure compaction fires on THIS line, as a percent of
    // its context window: the settings tab writes it per line, and the active
    // line's value is mirrored to the top level on every save (the compaction
    // backend reads that top-level leaf at trigger evaluation, hot, no
    // restart). The floor 50: below that the fixed overhead (system prompt +
    // tool definitions) plus the checkpoint floor would leave compaction
    // cycles almost nothing to free; the ceiling 99 leaves the line's own
    // output reservation to cap the effective point (the engine takes
    // `min(window x ratio, window - output)`). A line without a per-line value
    // already carries this top-level number (single-global-pct profiles).
    compactThresholdPct: mark(Schema.number()),
    compactTriggerAuto: mark(Schema.boolean()),
    compactTriggerTokens: mark(Schema.number()),
    // The compaction wiring status rode the pre-0.2.0 section base (the tab
    // rendered it); the 0.2.0 Config does not carry status fields - the
    // preset is statically declared by the bundle patch.
    compaction: Schema.object({
      presetGenerated: mark(Schema.boolean()).default(false),
      defaultPreset: mark(Schema.string()).default('standard'),
    }),
  })
}

/**
 * The plugin's cordis Config (0.2.0 host surface). Unknown keys pass through,
 * so a row base carrying extra keys (e.g. `provider`) stays intact.
 * @returns the schemastery object schema for the section.
 */
export function sectionSchema() {
  return buildSchema(plain)
}

/** The hot-editable cordis Config for the plugin row. */
export const Config = buildSchema(volatile)

/**
 * Cross-field validation for a resolved config the schema alone cannot
 * express. Fails loud so a bad settings write is refused at the write, not met
 * mid-request.
 * @param value - the resolved config, schema-valid by construction.
 * @throws {Error} when a field combination the adapter cannot serve.
 */
export function validateSection(value) {
  // Each check only fires on a field the document actually carries (a host
  // parse fills every schema default, so in the 0.2.0 store path everything
  // present is still checked; bare unit-test configs stay silent on absence).
  if (value.dialect !== undefined && DIALECTS.includes(value.dialect) === false) {
    throw new Error(`dsh-local-qol: dialect must be one of ${DIALECTS.map((d) => `"${d}"`).join(', ')}, got "${value.dialect}"`)
  }
  const EFFORT_FIELDS = ['top', 'kwargs', 'both']
  const BUDGET_FIELDS = ['reasoning_budget_tokens', 'thinking_budget', 'none']
  if (typeof value.effortField === 'string' && value.effortField !== '' && !EFFORT_FIELDS.includes(value.effortField)) {
    throw new Error(`dsh-local-qol: effortField must be one of ${EFFORT_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${value.effortField}"`)
  }
  if (typeof value.budgetField === 'string' && value.budgetField !== '' && !BUDGET_FIELDS.includes(value.budgetField)) {
    throw new Error(`dsh-local-qol: budgetField must be one of ${BUDGET_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${value.budgetField}"`)
  }
  if (typeof value.line === 'string' && value.line.trim() !== '' && !DIALECTS.includes(value.line.trim())) {
    throw new Error(`dsh-local-qol: line must be empty or one of ${DIALECTS.map((d) => `"${d}"`).join(', ')}, got "${value.line}"`)
  }
  const checkReviewSettings = (source, where) => {
    if (source.reviewMaxTokens !== undefined
      && (!Number.isInteger(source.reviewMaxTokens) || source.reviewMaxTokens < 0)) {
      throw new Error(`dsh-local-qol: ${where}reviewMaxTokens must be 0 (off) or a positive integer, got ${String(source.reviewMaxTokens)}`)
    }
    if (source.reviewEffort !== undefined && !REVIEW_EFFORTS.includes(source.reviewEffort)) {
      throw new Error(`dsh-local-qol: ${where}reviewEffort must be one of ${REVIEW_EFFORTS.map((effort) => `"${effort}"`).join(', ')}, got "${String(source.reviewEffort)}"`)
    }
  }
  checkReviewSettings(value, '')
  const budgets = value.thinkingBudgets ?? {}
  for (const [effort, budgetTokens] of Object.entries(budgets)) {
    if (!Number.isInteger(budgetTokens) || budgetTokens <= 0) {
      throw new Error(`dsh-local-qol: thinkingBudgets["${effort}"] must be a positive integer, got ${String(budgetTokens)}`)
    }
  }
  if (value.defaultThinkingBudget !== undefined && (!Number.isInteger(value.defaultThinkingBudget) || value.defaultThinkingBudget <= 0)) {
    throw new Error(`dsh-local-qol: defaultThinkingBudget must be a positive integer, got ${String(value.defaultThinkingBudget)}`)
  }
  // Preset-style cross check: thinking and answers share the line's output
  // cap, so every effort budget (and the default) must keep the answer's room
  // under it: `budget + TEXT_RESERVE_TOKENS <= cap`, refused at the write.
  // The strict joint check rides ONLY the live numbers: the top level (what
  // the adapter and the compaction backend read for the active line) and the
  // active line's own record. A parked remote line's stale combination is
  // allowed to persist (it becomes live numbers the moment it is selected,
  // where the same check catches it); the tab shows it as a red dot instead.
  const activeDialect = value.dialect === undefined ? 'llamacpp' : value.dialect
  const checkBudgetsFitCap = (cap, budgetMap, defaultBudget, where) => {
    if (!Number.isInteger(cap) || cap <= 0) return
    for (const [effort, budgetTokens] of Object.entries(budgetMap)) {
      if (Number.isInteger(budgetTokens) && budgetTokens + TEXT_RESERVE_TOKENS > cap) {
        throw new Error(`dsh-local-qol: ${where}thinkingBudgets["${effort}"] (${String(budgetTokens)}) leaves under ${TEXT_RESERVE_TOKENS} tokens of the output cap ${String(cap)} for the answer (thinking and answers share the cap): raise the cap or lower the budget`)
      }
    }
    if (Number.isInteger(defaultBudget) && defaultBudget + TEXT_RESERVE_TOKENS > cap) {
      throw new Error(`dsh-local-qol: ${where}defaultThinkingBudget (${String(defaultBudget)}) leaves under ${TEXT_RESERVE_TOKENS} tokens of the output cap ${String(cap)} for the answer: raise the cap or lower the budget`)
    }
  }
  // Thinking budgets only ride a normal request when the budget cap is on
  // (`effortControl !== false`) and the budget field is not disabled
  // (`budgetField !== 'none'`). This matches the settings tab's save gate:
  // dormant budgets may stay larger than the cap without blocking a save.
  const budgetsActive = value.effortControl !== false && value.budgetField !== 'none'
  if (budgetsActive) checkBudgetsFitCap(value.maxTokens, budgets, value.defaultThinkingBudget, '')
  const checkTriggerChoice = (source, where) => {
    if (source.compactTriggerAuto !== undefined && typeof source.compactTriggerAuto !== 'boolean') {
      throw new Error(`dsh-local-qol: ${where}compactTriggerAuto must be a boolean, got ${String(source.compactTriggerAuto)}`)
    }
    if (source.compactTriggerTokens !== undefined
      && (!Number.isInteger(source.compactTriggerTokens) || source.compactTriggerTokens < 0)) {
      throw new Error(`dsh-local-qol: ${where}compactTriggerTokens must be a non-negative integer, got ${String(source.compactTriggerTokens)}`)
    }
    const W = source.contextWindow
    const O = source.maxTokens
    if (!Number.isInteger(W) || W <= 0 || !Number.isInteger(O) || O <= 0 || W <= O) return
    const guard = wallGuardTokens(W, O)
    const safeMax = W - O - guard
    if (source.compactTriggerAuto === true) {
      const auto = autoCompactTriggerTokens(W, O)
      if (safeMax <= 0 || auto.triggerTokens <= 0) {
        throw new Error(`dsh-local-qol: ${where}output cap ${String(O)} and guard ${String(guard)} leave no input room in the ${String(W)}-token window for an automatic compaction trigger`)
      }
    }
    if (Number.isInteger(source.compactTriggerTokens) && source.compactTriggerTokens > 0) {
      if (safeMax <= 0) {
        throw new Error(`dsh-local-qol: ${where}output cap ${String(O)} and guard ${String(guard)} leave no input room in the ${String(W)}-token window`)
      }
      if (source.compactTriggerTokens > safeMax) {
        throw new Error(`dsh-local-qol: ${where}compactTriggerTokens must not exceed ${String(safeMax)} for this window and output cap, got ${String(source.compactTriggerTokens)}`)
      }
    }
  }
  // The per-line memory carries the same window numbers; validate each line
  // so a hand-edited document cannot park a malformed number, and the answer-
  // room cross check on top for the active line only.
  for (const [lineName, line] of Object.entries(value.lines ?? {})) {
    if (line === undefined || line === null || typeof line !== 'object') continue
    checkReviewSettings(line, `lines.${lineName}.`)
    for (const knob of ['contextWindow', 'maxTokens']) {
      const raw = line[knob]
      if (raw !== undefined && (!Number.isInteger(raw) || raw <= 0)) {
        throw new Error(`dsh-local-qol: lines.${lineName}.${knob} must be a positive integer, got ${String(raw)}`)
      }
    }
    for (const [effort, budgetTokens] of Object.entries(line.thinkingBudgets ?? {})) {
      if (!Number.isInteger(budgetTokens) || budgetTokens <= 0) {
        throw new Error(`dsh-local-qol: lines.${lineName}.thinkingBudgets["${effort}"] must be a positive integer, got ${String(budgetTokens)}`)
      }
    }
    const lineDefaultBudget = line.defaultThinkingBudget
    if (lineDefaultBudget !== undefined && (!Number.isInteger(lineDefaultBudget) || lineDefaultBudget <= 0)) {
      throw new Error(`dsh-local-qol: lines.${lineName}.defaultThinkingBudget must be a positive integer, got ${String(lineDefaultBudget)}`)
    }
    if (line.compactThresholdPct !== undefined
      && (!Number.isInteger(line.compactThresholdPct)
        || line.compactThresholdPct < 50 || line.compactThresholdPct > 99)) {
      throw new Error(`dsh-local-qol: lines.${lineName}.compactThresholdPct must be an integer 50..99, got ${String(line.compactThresholdPct)}`)
    }
    if (lineName === activeDialect && budgetsActive) {
      checkBudgetsFitCap(line.maxTokens, line.thinkingBudgets ?? {}, lineDefaultBudget, `lines.${lineName}.`)
    }
    const lineImages = line.summarize?.images
    if (lineImages !== undefined && lineImages !== 'strip' && lineImages !== 'keep') {
      throw new Error(`dsh-local-qol: lines.${lineName}.summarize.images must be "strip" or "keep", got "${lineImages}"`)
    }
    for (const knob of ['keepTurns', 'toolChars']) {
      const raw = line.summarize?.[knob]
      if (raw !== undefined && (!Number.isInteger(raw) || raw < 0)) {
        throw new Error(`dsh-local-qol: lines.${lineName}.summarize.${knob} must be a non-negative integer, got ${String(raw)}`)
      }
    }
    const lineCapRatio = line.summarize?.capRatio
    if (lineCapRatio !== undefined && (!Number.isFinite(lineCapRatio) || lineCapRatio < 0.1 || lineCapRatio > 2)) {
      throw new Error(`dsh-local-qol: lines.${lineName}.summarize.capRatio must be a number in 0.1..2, got ${String(lineCapRatio)}`)
    }
  }
  // Named custom profiles are independently selectable models, so every one is
  // live: validate its dialect/routing, positive geometry, budget-at-cap room,
  // trim knobs and trigger percent (not just the legacy active line).
  for (const [profileId, profile] of Object.entries(value.profiles ?? {})) {
    if (profile === undefined || profile === null || typeof profile !== 'object') continue
    const where = `profiles.${profileId}.`
    if (profile.dialect !== undefined && DIALECTS.includes(profile.dialect) === false) {
      throw new Error(`dsh-local-qol: ${where}dialect must be one of ${DIALECTS.map((d) => `"${d}"`).join(', ')}, got "${profile.dialect}"`)
    }
    if (typeof profile.effortField === 'string' && profile.effortField !== '' && !EFFORT_FIELDS.includes(profile.effortField)) {
      throw new Error(`dsh-local-qol: ${where}effortField must be one of ${EFFORT_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${profile.effortField}"`)
    }
    if (typeof profile.budgetField === 'string' && profile.budgetField !== '' && !BUDGET_FIELDS.includes(profile.budgetField)) {
      throw new Error(`dsh-local-qol: ${where}budgetField must be one of ${BUDGET_FIELDS.map((d) => `"${d}"`).join(', ')}, got "${profile.budgetField}"`)
    }
    for (const knob of ['contextWindow', 'maxTokens']) {
      const raw = profile[knob]
      if (raw !== undefined && (!Number.isInteger(raw) || raw <= 0)) {
        throw new Error(`dsh-local-qol: ${where}${knob} must be a positive integer, got ${String(raw)}`)
      }
    }
    for (const [effort, budgetTokens] of Object.entries(profile.thinkingBudgets ?? {})) {
      if (!Number.isInteger(budgetTokens) || budgetTokens <= 0) {
        throw new Error(`dsh-local-qol: ${where}thinkingBudgets["${effort}"] must be a positive integer, got ${String(budgetTokens)}`)
      }
    }
    if (profile.defaultThinkingBudget !== undefined && (!Number.isInteger(profile.defaultThinkingBudget) || profile.defaultThinkingBudget <= 0)) {
      throw new Error(`dsh-local-qol: ${where}defaultThinkingBudget must be a positive integer, got ${String(profile.defaultThinkingBudget)}`)
    }
    if (profile.effortControl !== false && profile.budgetField !== 'none') {
      checkBudgetsFitCap(profile.maxTokens, profile.thinkingBudgets ?? {}, profile.defaultThinkingBudget, where)
    }
    if (profile.defaultEffort !== undefined && profile.defaultEffort !== 'off' && (profile.thinkingBudgets ?? {})[profile.defaultEffort] === undefined) {
      throw new Error(`dsh-local-qol: ${where}defaultEffort "${profile.defaultEffort}" is not a declared effort ("off" + thinkingBudgets keys)`)
    }
    checkReviewSettings(profile, where)
    if (profile.compactThresholdPct !== undefined
      && (!Number.isInteger(profile.compactThresholdPct)
        || profile.compactThresholdPct < 50 || profile.compactThresholdPct > 99)) {
      throw new Error(`dsh-local-qol: ${where}compactThresholdPct must be an integer 50..99, got ${String(profile.compactThresholdPct)}`)
    }
    checkTriggerChoice(profile, where)
    const profileImages = profile.summarize?.images
    if (profileImages !== undefined && profileImages !== 'strip' && profileImages !== 'keep') {
      throw new Error(`dsh-local-qol: ${where}summarize.images must be "strip" or "keep", got "${profileImages}"`)
    }
    for (const knob of ['keepTurns', 'toolChars']) {
      const raw = profile.summarize?.[knob]
      if (raw !== undefined && (!Number.isInteger(raw) || raw < 0)) {
        throw new Error(`dsh-local-qol: ${where}summarize.${knob} must be a non-negative integer, got ${String(raw)}`)
      }
    }
    const profileCapRatio = profile.summarize?.capRatio
    if (profileCapRatio !== undefined && (!Number.isFinite(profileCapRatio) || profileCapRatio < 0.1 || profileCapRatio > 2)) {
      throw new Error(`dsh-local-qol: ${where}summarize.capRatio must be a number in 0.1..2, got ${String(profileCapRatio)}`)
    }
  }
  if (value.defaultEffort !== undefined && value.defaultEffort !== 'off' && budgets[value.defaultEffort] === undefined) {
    throw new Error(`dsh-local-qol: defaultEffort "${value.defaultEffort}" is not a declared effort ("off" + thinkingBudgets keys)`)
  }
  if (value.summarize !== undefined) {
    const images = value.summarize?.images
    if (images !== undefined && images !== 'strip' && images !== 'keep') {
      throw new Error(`dsh-local-qol: summarize.images must be "strip" or "keep", got "${images}"`)
    }
    for (const knob of ['keepTurns', 'toolChars']) {
      const raw = value.summarize?.[knob]
      if (raw !== undefined && (!Number.isInteger(raw) || raw < 0)) {
        throw new Error(`dsh-local-qol: summarize.${knob} must be a non-negative integer, got ${String(raw)}`)
      }
    }
    const capRatio = value.summarize?.capRatio
    if (capRatio !== undefined && (!Number.isFinite(capRatio) || capRatio < 0.1 || capRatio > 2)) {
      throw new Error(`dsh-local-qol: summarize.capRatio must be a number in 0.1..2, got ${String(capRatio)}`)
    }
  }
  // The status fields ride the legacy section base only; a 0.2.0 Config has
  // none. Validate them when present so a hand-edited legacy document cannot
  // park junk the old tab would render.
  if (value.compactThresholdPct !== undefined
    && (!Number.isInteger(value.compactThresholdPct)
      || value.compactThresholdPct < 50 || value.compactThresholdPct > 99)) {
    throw new Error(`dsh-local-qol: compactThresholdPct must be an integer 50..99, got ${String(value.compactThresholdPct)}`)
  }
  checkTriggerChoice(value, '')
  if (value.compaction !== undefined) {
    if (typeof value.compaction?.presetGenerated !== 'boolean') {
      throw new Error(`dsh-local-qol: compaction.presetGenerated must be a boolean, got ${String(value.compaction?.presetGenerated)}`)
    }
    if (typeof value.compaction?.defaultPreset !== 'string' || value.compaction.defaultPreset.trim() === '') {
      throw new Error(`dsh-local-qol: compaction.defaultPreset must be a non-empty string, got ${String(value.compaction?.defaultPreset)}`)
    }
  }
}
