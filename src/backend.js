/**
 * The Qwen3.8 local-line compaction backend: the stock basic compaction
 * engine with two overrides.
 *
 * - `compactIfNeeded`: before each trigger evaluation, the live trigger from
 *   the user-settings section (auto token trigger, manual `compactTriggerTokens`,
 *   or legacy `compactThresholdPct` read-compatible) becomes the engine's
 *   `thresholdRatio`, so a saved trigger change applies without restart.
 *   `headroomTokens` always becomes the wall guard (a quarter of the line's
 *   output cap), leaving room for one step's growth before the server's
 *   context-overflow wall. Without a settings section (env layer / bare unit
 *   receivers) the row's ratio stands and the guard still applies.
 * - `summarize`: the summarizer prefill is trimmed before the one-shot call
 *   (recent reasoning only, images stripped, tool results capped). The trim
 *   keeps the auxiliary call's input bounded so a slow local model does not
 *   idle out under the stream watchdog; thinking stays off for the call
 *   because the wire forces it off for `purpose: 'compaction'` requests, so
 *   the whole output cap is available for the checkpoint instead of burning
 *   it on thinking. The call's output cap is then derived per request from
 *   the trimmed prefill and the active line's window (see
 *   {@link QwenLocalCompaction.summarize}) instead of trusting one pinned
 *   number across window sizes, and a geometrically hopeless prefill is
 *   refused before the call.
 *
 * Mounted as a service row in the `local` agent preset roster declared by this
 * bundle (`presets/local.patch.yml`), inside the preset's isolated compaction
 * group. The row config is the stock `BasicCompactionConfig`; its `maxTokens`
 * is a FLOOR under the adaptive cap (the row ships 24576 as the no-geometry
 * fallback), never a ceiling for a line that affords more. The
 * trigger and trim knobs come from the plugin row's live config (the Settings
 * tab's `compactThresholdPct` and `summarize` block, via the module mirror
 * {@link liveConfigView}) while that row is mounted, else the legacy settings
 * namespace, else environment variables (see {@link resolveTrimKnobs}) so the
 * row carries no keys the stock config schema does not know.
 *
 * @module dsh-local-qol/backend
 */
import BasicCompactionEngine from '@deepseek-ai/dsh-compaction-basic'
import { plainConfig, DEFAULT_PROVIDER } from './config.js'
import { prepareSummaryRegion, resolveTrimKnobs, DEFAULT_TRIM_KNOBS, estimatePrefillTokens } from './prepare.js'
import { NS, liveConfigView } from './settings-section.js'
import { autoCompactTriggerTokens, wallGuardTokens } from './trigger.js'

/** Inclusive bounds for the legacy live trigger percent (mirrors `validateSection`). */
const TRIGGER_PCT_MIN = 50
const TRIGGER_PCT_MAX = 99

/**
 * Room the derived summary cap always keeps free below the window: the chat
 * template's framing and the estimator's own tolerance. A safety invariant,
 * not a deployment knob.
 */
const SUMMARY_MARGIN_TOKENS = 2048

/** Unwrap one value a volatile leaf may deliver wrapped. */
function plainValue(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
}

/** The active line's geometry, or undefined when the section is unusable. */
function wallGeometry(section) {
  const windowTokens = plainValue(section?.contextWindow)
  const outputTokens = plainValue(section?.maxTokens)
  const ok = Number.isInteger(windowTokens) && windowTokens > 0
    && Number.isInteger(outputTokens) && outputTokens >= 0 && windowTokens > outputTokens
  return ok ? { windowTokens, outputTokens } : undefined
}

/**
 * The wall guard for one source: the section or profile mirrors the active
 * line's `contextWindow` / `maxTokens`, so the guard follows that profile.
 * @param source - settings section or named profile (or undefined).
 * @returns the token count for the engine config's `headroomTokens`.
 */
function sourceWallGuardTokens(source) {
  const geometry = wallGeometry(source)
  return geometry === undefined
    ? 10000
    : wallGuardTokens(geometry.windowTokens, geometry.outputTokens)
}

/**
 * The user-settings section, live. The 0.2.0 route: this module's mirror of
 * the plugin row's config, published by the entry fiber (`publishLiveConfig`)
 * and resolved through `plainConfig` per read, so hot commits are seen
 * immediately. The legacy route, kept for the env layer and bare unit
 * receivers that still serve one: a context settings namespace under
 * {@link NS}. Module function, no private-member access, so prototype-only
 * receivers keep working.
 * @param ctx - the engine's cordis context.
 * @returns the resolved section object, or undefined without either route.
 */
function settingsSection(ctx) {
  const live = liveConfigView()
  if (live !== null && typeof live === 'object') return plainConfig(live)
  const settings = typeof ctx?.get === 'function' ? ctx.get('settings') : undefined
  const section = typeof settings?.get === 'function' ? settings.get(NS) : undefined
  return section !== null && typeof section === 'object' ? section : undefined
}

/** Auto trigger ratio for one source's window/output geometry. */
function autoThresholdRatio(source) {
  const geometry = wallGeometry(source)
  if (geometry === undefined) return undefined
  const auto = autoCompactTriggerTokens(geometry.windowTokens, geometry.outputTokens)
  return auto.triggerTokens > 0 ? auto.triggerTokens / geometry.windowTokens : undefined
}

/**
 * Resolve one source's threshold ratio. Precedence:
 * 1. explicit `compactTriggerAuto: true`
 * 2. manual token count `compactTriggerTokens > 0` (clamped to the hard safe ceiling)
 * 3. legacy `compactThresholdPct` 50..99 (old effective behavior untouched)
 * 4. implicit auto token trigger from the profile's own window/output cap.
 * @param source - resolved section or custom profile (volatile leaves unwrapped).
 * @returns ratio in (0, 1), or undefined when geometry cannot yield one.
 */
function sourceThresholdRatio(source) {
  if (plainValue(source?.compactTriggerAuto) === true) return autoThresholdRatio(source)
  const tokens = plainValue(source?.compactTriggerTokens)
  if (Number.isInteger(tokens) && tokens > 0) {
    const geometry = wallGeometry(source)
    if (geometry === undefined) return undefined
    const guard = wallGuardTokens(geometry.windowTokens, geometry.outputTokens)
    const safeMax = geometry.windowTokens - geometry.outputTokens - guard
    if (safeMax <= 0) return undefined
    return Math.min(tokens, safeMax) / geometry.windowTokens
  }
  const pct = plainValue(source?.compactThresholdPct)
  if (Number.isInteger(pct) && pct >= TRIGGER_PCT_MIN && pct <= TRIGGER_PCT_MAX) return pct / 100
  return autoThresholdRatio(source)
}

/**
 * The live trigger ratio for the top-level/default profile.
 * @param section - resolved user-settings section (or undefined).
 * @returns ratio in (0, 1), or undefined when no usable geometry/value exists.
 */
function liveThresholdRatio(section) {
  return sourceThresholdRatio(section)
}

/** Provider route ids that serve every profile (the legacy default is qwen38). */
function providerIds(section) {
  const raw = plainValue(section?.provider)
  if (Array.isArray(raw)) {
    const ids = raw.map((route) => String(route).trim()).filter((route) => route !== '')
    if (ids.length > 0) return ids
  }
  return [DEFAULT_PROVIDER]
}

/** Profile-local trigger ratio, falling back to the default line's ratio. */
function profileThresholdRatio(profile, fallback) {
  return sourceThresholdRatio(profile) ?? fallback
}

/**
 * Exact provider/model policies for the named profiles. The legacy default
 * profile stays the engine-global policy (so unknown aliases keep its rules);
 * each custom profile routes by its stable model id and overrides the default.
 * @param section - resolved live settings section.
 * @param base - validated row base configuration.
 * @param override - optional `{provider, model, maxTokens}` for one summarizer call.
 * @returns modelPolicies entries accepted by BasicCompactionEngine.
 */
function profilePolicies(section, base, override = null) {
  const profiles = section?.profiles
  if (profiles === null || typeof profiles !== 'object' || Array.isArray(profiles)) return []
  const fallbackRatio = liveThresholdRatio(section) ?? base.thresholdRatio
  const providers = providerIds(section)
  const policies = []
  for (const [id, profile] of Object.entries(profiles)) {
    if (profile === null || typeof profile !== 'object') continue
    const ratio = profileThresholdRatio(profile, fallbackRatio)
    const guard = sourceWallGuardTokens(profile)
    const floor = Math.max(base.maxTokens ?? 0, Number.isInteger(profile.maxTokens) ? profile.maxTokens : 0)
    for (const provider of providers) {
      policies.push({
        provider,
        model: id,
        thresholdRatio: ratio,
        headroomTokens: guard,
        maxTokens: override !== null && override.provider === provider && override.model === id && override.maxTokens !== undefined
          ? override.maxTokens
          : floor,
      })
    }
  }
  return policies
}

/** The routed provider/model for the current conversation, when one is visible. */
function targetRoute(agent) {
  const header = typeof agent?.session?.requestHeader === 'function' ? agent.session.requestHeader() : undefined
  const config = header?.config
  if (typeof config?.provider === 'string' && typeof config?.model === 'string') {
    return { provider: config.provider, model: config.model }
  }
  const options = agent?.options
  if (typeof options?.provider === 'string' && typeof options?.model === 'string') {
    return { provider: options.provider, model: options.model }
  }
  return undefined
}

/** Profile block matching the routed model, else the legacy default section. */
function profileForTarget(section, target) {
  const profiles = section?.profiles
  if (profiles !== null && typeof profiles === 'object' && !Array.isArray(profiles)
    && target !== undefined && Object.hasOwn(profiles, target.model)) {
    return profiles[target.model]
  }
  return section
}

/**
 * Basic compaction with a live trigger ratio and a trimmed summarizer prefill.
 */
export class QwenLocalCompaction extends BasicCompactionEngine {
  /** The row config, kept as the untouched base each trigger evaluation rebuilds from. */
  baseConfig

  /** @param ctx - cordis context; @param config - the stock `BasicCompactionConfig` from the service row. */
  constructor(ctx, config) {
    super(ctx, config)
    this.baseConfig = this.config
  }

  /**
   * Apply the live trigger ratio and the linear wall guard to the engine
   * config, then delegate: the pressure decision stays the stock path
   * (`min(window x thresholdRatio, window - reserved output - headroomTokens)`).
   * The trigger is an independent absolute token count (auto derived per
   * profile or a manual token ≤ window - output - guard); the guard is the
   * safety wiggle below the wall. Without a resolvable live ratio the row
   * base's ratio stands, so a removed setting never leaves a stale one; the
   * guard applies either way.
   * @param agent - agent whose latest durable routed request is measured.
   * @param trigger - normal step-boundary pressure or context-overflow recovery.
   * @param signal - live turn cancellation signal forwarded to summarization.
   * @returns the latest summary compaction result, or `null` when no summary ran.
   */
  async compactIfNeeded(agent, trigger, signal) {
    const base = this.baseConfig ?? this.config
    const section = settingsSection(this.ctx)
    const ratio = liveThresholdRatio(section)
    const guard = sourceWallGuardTokens(section) ?? 10000
    const modelPolicies = profilePolicies(section, base)
    this.config = ratio === undefined
      ? { ...base, headroomTokens: guard, modelPolicies }
      : { ...base, thresholdRatio: ratio, headroomTokens: guard, modelPolicies }
    return super.compactIfNeeded(agent, trigger, signal)
  }

  /**
   * Trim the replayed region, derive this call's output cap from the trimmed
   * prefill and the active line's window, then delegate to the stock
   * summarization path (target resolution, the `reasoningEffort: off` one-shot
   * `ctx.llm.stream()` call, and the checkpoint envelope) so every pricing
   * and replay decision stays the engine's.
   *
   * The derived cap: `min(window - prefill - margin, max(floor, capRatio x
   * prefill))`, where the floor is the larger of the row's `maxTokens` and the
   * line's configured output cap (what the wire would send today) and the
   * first term is the room left below the line's context window. A prefill a
   * verbose model could not summarize within that room is refused before the
   * call, with the geometry numbers named, instead of burning a slow local run
   * into `finish_reason: length`. Without a resolvable line geometry the
   * stock pinned cap stands unchanged.
   * @param input - replayed conversation prefix (system, tools, and leading messages) to condense.
   * @param agent - supplies routed-model history, fallback model, and session id.
   * @param signal - optional cancellation forwarded to the adapter.
   * @returns safe text summary blocks and the exact auxiliary call envelope and output.
   */
  async summarize(input, agent, signal) {
    // Trim knobs and geometry follow the routed profile when one is visible:
    // top-level defaults for the legacy profile, the profile block for a named
    // model. Without a routed target, the legacy section (or env layer) stands.
    const section = settingsSection(this.ctx)
    const target = targetRoute(agent)
    const profile = profileForTarget(section, target)
    const sectionKnobs = (profile !== undefined && profile !== null && typeof profile === 'object' && profile !== section
      && profile.summarize !== undefined)
      ? profile.summarize
      : section?.summarize
    const knobs = sectionKnobs !== undefined && typeof sectionKnobs === 'object'
      ? { ...DEFAULT_TRIM_KNOBS, ...sectionKnobs }
      : resolveTrimKnobs(process.env)
    const prepared = prepareSummaryRegion(input.messages, knobs)
    const geometry = wallGeometry(profile)
    const base = this.baseConfig ?? this.config
    if (geometry !== undefined) {
      const prefill = estimatePrefillTokens(prepared, input.tools)
      const floor = Math.max(base.maxTokens ?? 0, geometry.outputTokens)
      const upper = geometry.windowTokens - prefill - SUMMARY_MARGIN_TOKENS
      if (upper < floor) {
        throw new Error(`dsh-local-qol: compaction refused before the call: the trimmed summarizer prefill (~${prefill} tokens) leaves ${Math.max(upper, 0)} tokens of the ${geometry.windowTokens}-token line for a checkpoint that needs at least ${floor}. Lower the compaction trigger tokens, keep fewer turns or fewer tool characters, or raise the line's context window.`)
      }
      const ratio = Number(knobs.capRatio)
      const safeRatio = Number.isFinite(ratio) && ratio > 0 ? Math.min(Math.max(ratio, 0.1), 2) : DEFAULT_TRIM_KNOBS.capRatio
      const desired = Math.max(floor, Math.ceil(safeRatio * prefill))
      const cap = Math.min(desired, upper)
      const profiles = section?.profiles
      const customTarget = target !== undefined && profiles !== null && typeof profiles === 'object'
        && !Array.isArray(profiles) && Object.hasOwn(profiles, target.model)
      const override = customTarget ? { provider: target.provider, model: target.model, maxTokens: cap } : null
      this.config = { ...base, maxTokens: cap, modelPolicies: profilePolicies(section, base, override) }
    } else {
      this.config = { ...base, modelPolicies: profilePolicies(section, base) }
    }
    return super.summarize({ ...input, messages: prepared }, agent, signal)
  }
}

export default QwenLocalCompaction
