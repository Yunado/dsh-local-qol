/**
 * The Qwen3.8 local-line adapter: one HTTP request per model call against a
 * local server's OpenAI-compatible `/chat/completions` endpoint (llama-server
 * or NInfer serve), translated into the harness stream vocabulary with the
 * Qwen thinking dialect (per-request effort + hard thinking budget) and
 * reasoning-token usage.
 *
 * @module dsh-local-qol/adapter
 */
import {
  CONTEXT_WINDOW_EXCEEDED_CODE,
  LlmAdapter,
  LlmError,
  attributionHeaders,
  errorChain,
} from '@deepseek-ai/dsh-llm'
import {
  chatCompletionsUrl,
  chunksFromCompletion,
  createChunkTranslator,
  createSseParser,
  buildQwenBody,
  ninferVisionTokens,
  parseFrame,
  requestHeaders,
  UNSUPPORTED_CONTENT_CODE,
  PROVIDER_PROTOCOL_ERROR_CODE,
  PROVIDER_ERROR_CODE,
} from './wire.js'

/** The server could not be reached at all (refused, DNS failure, reset). */
export const PROVIDER_UNREACHABLE_CODE = 'PROVIDER_UNREACHABLE'

/** The server answered with a non-2xx status. */
export const PROVIDER_HTTP_ERROR_CODE = 'PROVIDER_HTTP_ERROR'

/** Human-readable provider name reported for every route this adapter owns. */
export const PROVIDER_NAME = 'Local LLM'

/** How much of an error body is quoted back in the failure message. */
const MAX_ERROR_BODY_CHARS = 500

/**
 * Ordered field-routing candidates tried when a server rejects a request for
 * carrying a field it does not know. The first candidate is the standard
 * OpenAI-compatible placement; the rest walk the documented placements so a
 * strict server (NInfer's template whitelist, oMLX's native thinking_budget,
 * TabbyAPI/llama.cpp native fields) works without the user touching Advanced.
 */
const FALLBACK_ROUTES = [
  { effortField: 'top', budgetField: 'reasoning_budget_tokens' },
  { effortField: 'top', budgetField: 'thinking_budget' },
  { effortField: 'top', budgetField: 'none' },
  { effortField: 'kwargs', budgetField: 'reasoning_budget_tokens' },
  { effortField: 'kwargs', budgetField: 'thinking_budget' },
  { effortField: 'kwargs', budgetField: 'none' },
  { effortField: 'both', budgetField: 'reasoning_budget_tokens' },
  { effortField: 'both', budgetField: 'thinking_budget' },
  { effortField: 'both', budgetField: 'none' },
]

/** A 4xx body that names an effort/budget field or an unknown/extra field. */
const FIELD_REJECTION_RE = /(reasoning_effort|reasoning_budget_tokens|thinking_budget|chat_template_kwargs|unknown[ _-]?(field|parameter|argument|key)|unrecogni[sz]ed|extra[ _-]?(field|inputs?|parameter|key)|unexpected[ _-]?(field|parameter|property)|not[ _-]?permitted|not[ _-]?allowed|unsupported[ _-]?(field|parameter|property)|invalid[ _-]?(field|parameter|argument|key))/i

/** Whether a server response is a field-routing rejection worth retrying. */
function isFieldRejection(status, detail) {
  return (status === 400 || status === 422) && FIELD_REJECTION_RE.test(detail)
}

/** Effort-name tokenizer for validation errors: names only, boundaries guarded. */
const EFFORT_TOKEN_RE = /(?<![a-z_])(minimal|low|medium|high|xhigh|max|ultra)(?![a-z_])/gi
const EFFORT_HINT_RE = /\b(?:reasoning[_ ]?effort|effort)\b|supported\s+(?:types|values|efforts)|valid\s+(?:types|values|efforts)|allowed\s+(?:types|values|efforts)/i
const EFFORT_RANKS = Object.freeze({ minimal: 1, low: 2, medium: 3, high: 4, xhigh: 5, max: 6, ultra: 7 })

/**
 * Extract the server's supported thinking-effort names from a 400/422 effort
 * rejection body (e.g. Qwen's "Supported types are xhigh (default), medium,
 * and low"). Only bodies that talk about effort / supported types qualify, so
 * a context-length error can never be misread as an effort vocabulary.
 * @param status - HTTP status of the failed response.
 * @param detail - decoded error body text.
 * @returns unique supported active effort names, or null when not an effort rejection.
 */
function parseSupportedEfforts(status, detail) {
  if (status !== 400 && status !== 422) return null
  if (typeof detail !== 'string' || !EFFORT_HINT_RE.test(detail)) return null
  const names = [...new Set((detail.match(EFFORT_TOKEN_RE) ?? []).map((name) => name.toLowerCase()))]
  return names.length > 0 ? names : null
}

/**
 * Map the fixed DSH ladder onto a server's supported names: exact match, else
 * the nearest higher supported tier, else the highest supported lower tier
 * (clamp at the top). Every canonical tier receives a wire name.
 * @param names - supported server effort names (active tiers only).
 * @returns sparse wire-name map for low/medium/high/xhigh/max.
 */
function buildEffortMapping(names) {
  // Canonical escalation ladder (Cline's normalizeReasoningEffort): find the
  // nearest supported rung by index distance; on a tie prefer the higher
  // capability. This replaces the home-grown "nearest-higher-only" wheel.
  const order = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']
  const indexOf = (name) => {
    if (name === 'ultra') return order.indexOf('max')
    return order.indexOf(name)
  }
  const supported = [...new Set(names.filter((name) => indexOf(name) >= 0))]
  if (supported.length === 0) return null
  supported.sort((a, b) => indexOf(a) - indexOf(b) || (a === 'max' ? 1 : 0) - (b === 'max' ? 1 : 0))
  const map = {}
  for (const target of ['low', 'medium', 'high', 'max']) {
    if (supported.includes(target)) { map[target] = target; continue }
    const requested = indexOf(target)
    let nearest = supported[0]
    let nearestDistance = Math.abs(indexOf(nearest) - requested)
    for (const candidate of supported.slice(1)) {
      const distance = Math.abs(indexOf(candidate) - requested)
      // Sorted ascending, so <= lets a farther-or-equal later rung win a tie:
      // equal distance prefers the higher capability.
      if (distance <= nearestDistance) {
        nearest = candidate
        nearestDistance = distance
      }
    }
    map[target] = nearest
  }
  return map
}

/**
 * Built-in per-family wire mapping used when no manual thinkingLevelMap entry
 * and no discovered supported list exist: DeepSeek/GLM fold medium onto high;
 * Qwen3.8 caps high/xhigh/max at xhigh; Qwen4 exposes only xhigh/high/low/off,
 * so medium folds onto high and max/xhigh onto xhigh; MiniMax M3.1 passes the
 * standard ladder through; unlisted models fold xhigh/max onto high.
 * Manual mappings and discovered lists both take precedence over this hint.
 * @param model - configured server model id.
 * @returns wire-name map.
 */
function familyEffortHint(model) {
  const m = String(model ?? '').toLowerCase()
  if (m.includes('deepseek')) return { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' }
  if (m.includes('glm')) return { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' }
  if (m.includes('qwen3.8') || m.includes('qwen3-8') || m.includes('qwen3_8')) {
    return { low: 'low', medium: 'medium', high: 'xhigh', xhigh: 'xhigh', max: 'xhigh' }
  }
  if (m.includes('qwen4')) {
    return { low: 'low', medium: 'high', high: 'high', xhigh: 'xhigh', max: 'xhigh' }
  }
  if (m.includes('minimax')) {
    return { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' }
  }
  // Cline's custom/unlisted-model rule: only broadly supported effort values.
  // Minimal folds into low, xhigh/max fold into high unless a family hint or
  // discovered server list says otherwise.
  return { low: 'low', medium: 'medium', high: 'high', xhigh: 'high', max: 'high' }
}

/**
 * Scan a /v1/models payload for an effort-support list (e.g. basalt's
 * data[].reasoning.supported_efforts). Only arrays under a key that names
 * efforts/reasoning qualify, and only active tier names count (none/off are
 * toggles, not tiers).
 * @param payload - parsed model metadata.
 * @param requestedModel - the configured model id, preferred when several are listed.
 * @returns active supported effort names, or null.
 */
function scanMetadataEfforts(payload, requestedModel) {
  const pickActive = (names) => {
    const active = names
      .filter((name) => typeof name === 'string')
      .map((name) => name.trim().toLowerCase())
      .filter((name) => EFFORT_RANKS[name] !== undefined)
    return active.length > 0 ? [...new Set(active)] : null
  }
  const scan = (node, depth) => {
    if (depth > 6 || node === null || typeof node !== 'object') return null
    if (Array.isArray(node)) {
      for (const entry of node) {
        const hit = scan(entry, depth + 1)
        if (hit !== null) return hit
      }
      return null
    }
    // Prefer the configured model entry when a list carries several models.
    if (Array.isArray(node.data)) {
      const exact = node.data.find((entry) => entry && typeof entry === 'object' && entry.id === requestedModel)
      if (exact !== undefined) {
        const hit = scan(exact, depth + 1)
        if (hit !== null) return hit
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (Array.isArray(value) && /effort|reasoning/i.test(key)) {
        const names = value.map((entry) => {
          if (typeof entry === 'string') return entry
          if (entry !== null && typeof entry === 'object') return entry.id ?? entry.name ?? entry.effort ?? ''
          return ''
        })
        const hit = pickActive(names)
        if (hit !== null) return hit
      }
      const hit = scan(value, depth + 1)
      if (hit !== null) return hit
    }
    return null
  }
  return scan(payload, 0)
}

/**
 * Conservative visual-token estimate for one image on the llama.cpp line:
 * the server resizes into its `--image-min-tokens`/`--image-max-tokens`
 * window (1024–1536 in the production bat), so the clamp maximum is the
 * safe upper bound for the token meter.
 */
const LLMACPP_IMAGE_TOKEN_CAP = 1536

/**
 * Adapter for the local Qwen3.8 line. It owns no credentials store, no model
 * catalog beyond the configured model, and no retry policy: the harness
 * supplies those. Every failure surfaces as an {@link LlmError} with a stable
 * code rather than an empty stream.
 */
export class QwenLocalAdapter extends LlmAdapter {
  #configSource
  #fetch
  /** Wire-name maps learned from validation errors or metadata probes, keyed by profile/server variant. */
  #learnedEffortMaps = new Map()
  /** Background /v1/models metadata probes already dispatched, one per profile/server variant. */
  #probedEffortKeys = new Set()

  /**
   * @param config - resolved configuration from `resolveConfig()` (or a test
   * double), or a zero-arg source returning one: the settings section makes
   * the resolved value change live, and the adapter reads it per request.
   * @param config.baseURL - server base URL, including `/v1`.
   * @param config.model - model id to send when a request omits one.
   * @param config.displayName - selector name shown in the GUI; falls back to the model id.
   * @param config.apiKey - optional server `--api-key` credential.
   * @param config.dialect - `ninfer`, `llamacpp`, or `tabbyapi`; selects the thinking wire.
   * @param config.contextWindow - declared context capacity for pressure compaction.
   * @param config.maxTokens - declared per-request output cap.
   * @param config.thinkingBudgets - per-effort hard thinking budgets.
   * @param config.thinkingLevelMap - effort id to wire effort-name map.
   * @param config.includeUsage - request stream usage reporting.
   * @param config.attachment - the optional attachment service (image bytes).
   * @param config.fetch - injectable fetch, for tests.
   */
  constructor(config = {}) {
    super()
    this.#configSource = typeof config === 'function' ? config : () => config
    this.#fetch = this.#configSource().fetch ?? globalThis.fetch
  }

  /** The live resolved configuration (settings section value when installed). */
  get #config() {
    return this.#configSource()
  }

  get #baseURL() {
    return this.#config.baseURL
  }

  get #model() {
    return this.#config.model
  }

  /**
   * Select the server configuration a routed model id addresses. A custom
   * profile key routes to its own block and uses that block's wire `model`;
   * the legacy default and unknown aliases keep the historical behavior
   * (default block, caller's model id on the wire).
   * @param model - exact model id passed by the caller.
   * @returns `{ key, config, wireModel }` for this call.
   */
  #selection(model) {
    const root = this.#configSource()
    const profiles = root.profiles !== null && typeof root.profiles === 'object' ? root.profiles : {}
    if (typeof model === 'string' && Object.hasOwn(profiles, model)) {
      const config = profiles[model]
      const wireModel = typeof config.model === 'string' && config.model.trim() !== '' ? config.model : model
      return { key: model, config, wireModel }
    }
    const wireModel = typeof model === 'string' && model.trim() !== '' ? model : root.model
    return { key: '__default__', config: root, wireModel }
  }

  /** Stable key for one profile's live server/model variant (probes and learned maps). */
  #variantKey(profileKey, config) {
    return `${profileKey}\u0000${config.baseURL}\u0000${config.model}`
  }

  /**
   * The optional attachment store, read live: the plugin supplies it through
   * a `ctx.inject` child fiber whose callback can run after this adapter is
   * constructed, so a construction-time capture would lock in `undefined`
   * forever. `undefined` where the profile has no store: image blocks then
   * degrade to text placeholders.
   */
  get #attachment() {
    return this.#configSource().attachment
  }

  /** The chat-completions endpoint this adapter posts to. */
  get url() {
    return chatCompletionsUrl(this.#baseURL)
  }

  /**
   * @param provider - a route registered for this adapter.
   * @returns display metadata for that route.
   */
  providerInfo(provider) {
    return { id: provider, name: PROVIDER_NAME }
  }

  /**
   * Advertise the configured model. The local server serves whatever weights
   * it was started with, named by its alias; the catalog is advisory, so an
   * unlisted id passed by the caller is still forwarded. The selector name is
   * the configured display name (the wire id is an artifact alias) or the
   * model id when no display name is configured.
   * @param provider - a provider route owned by this adapter.
   * @returns the single configured model entry.
   */
  async listModels(provider) {
    const cfg = this.#configSource()
    const models = [{
      provider,
      id: cfg.model,
      name: cfg.displayName || cfg.model,
      inputModalities: ['text', 'image'],
    }]
    const seen = new Set([cfg.model])
    for (const [id, profile] of Object.entries(cfg.profiles ?? {})) {
      if (id === '' || seen.has(id)) continue
      seen.add(id)
      models.push({
        provider,
        id,
        name: profile.displayName || profile.model || id,
        inputModalities: ['text', 'image'],
      })
    }
    return models
  }

  /**
   * Resolve exact-model metadata: the declared context capacity (required by
   * the pressure compaction policy) and the selectable reasoning efforts with
   * their adapter-configured hard budgets. Requests carrying an effort this
   * adapter does not declare fail with `UNSUPPORTED_REASONING_EFFORT` before
   * any wire traffic.
   * @param provider - registered provider route.
   * @param model - exact model id.
   * @returns provider/model identity plus context, call-default, and reasoning metadata.
   */
  async resolveModel(provider, model) {
    const selection = this.#selection(model)
    const config = selection.config
    // Fire-and-forget capability discovery: servers that publish supported
    // effort names in /v1/models (basalt does) teach the adapter its mapping
    // without delaying resolution or adding a generation request. Errors are
    // silent; a validation rejection still teaches the same map lazily.
    if (typeof config.baseURL === 'string' && config.baseURL.trim() !== '') this.#startEffortProbe(selection.key, config)
    const efforts = [{ id: 'off', name: 'off' }]
    for (const id of ['low', 'medium', 'high', 'max']) {
      const budgetTokens = config.thinkingBudgets?.[id]
      if (typeof budgetTokens === 'number') efforts.push({ id, name: id, budgetTokens })
    }
    const info = {
      provider,
      id: model,
      name: config.displayName || selection.wireModel,
      context: { contextWindow: config.contextWindow },
      defaultMaxTokens: config.maxTokens,
      // Both local Qwen lines are vision-capable (NInfer --vision; the llama
      // line ships an mmproj), and the image-capability gate resolves this
      // method — not listModels — so the modalities must be declared here too.
      inputModalities: ['text', 'image'],
      // The host keeps tool-roster change notices (developer messages with
      // tool-addition / tool-removal blocks) in history for routes that
      // understand them; the wire renders each as a short factual note (see
      // wire.js developerMessageText). Without this declaration the host
      // strips them and small local models never learn a tool vanished.
      toolUpdate: 'in-history',
    }
    // The five-level ladder is always exposed: even with the budget cap off,
    // the selected effort name is still sent. Declaring the default suppresses
    // the selector's built-in "Default" row, which on this line is redundant
    // with `off`; undeclared requests materialize the default instead of
    // hitting the server default.
    info.reasoning = { efforts, defaultEffort: config.defaultEffort }
    return info
  }

  /**
   * Synchronous per-request image pricing for the token meter. The alpha.3
   * meter resolves this unguarded on every measurement, and the rc.2 base
   * class predates the seam, so the adapter supplies the method. Every local
   * Qwen line is vision-capable: the NInfer line prices with its exact patch
   * formula; the llama.cpp line is clamped server-side, so the clamp maximum
   * is the conservative estimate; the TabbyAPI line (ExLlamaV3) prices its
   * vision tokens through the model's image processor, which the wire does
   * not pin — until that count is measured, the capacity is reported unknown
   * (the meter then leaves image capacity out of the projection). The
   * data-URL wire carries no model-visible text for a priced image, so the
   * priced text is empty.
   * @param provider - a registered provider route.
   * @param model - the exact model id.
   * @returns one synchronous price per request image occurrence, or undefined where the capacity is unknown.
   */
  imageRequestPricing(_provider, model) {
    const dialect = this.#selection(model).config.dialect
    if (dialect === 'tabbyapi' || dialect === 'omlx') return undefined
    const llamacpp = dialect === 'llamacpp'
    // The meter prices ImageBlocks ({ type:'image', attachment, offloaded? }):
    // dimensions live on the durable attachment ref, never on the block.
    // Offloaded occurrences ride as placeholder text (no visual tokens);
    // a ref missing dimensions prices at a 1024x1024 guess rather than NaN,
    // because a NaN price poisons the meter's walk-back (>= checks go false).
    return {
      priceImages: (images) => images.map((ref) => {
        if (ref.offloaded) return { visualTokens: 0, text: '' }
        if (llamacpp) return { visualTokens: LLMACPP_IMAGE_TOKEN_CAP, text: '' }
        const attachment = ref.attachment
        return {
          visualTokens: ninferVisionTokens(
            attachment?.width ?? 1024,
            attachment?.height ?? 1024,
          ),
          text: '',
        }
      }),
    }
  }

  /**
   * Stream one model call.
   * @param options - the assembled request; `options.signal` is forwarded to `fetch`.
   * @yields harness stream chunks, terminal `finish` last.
   */
  async *stream(options) {
    assertRepresentable(options)
    const screenshotTarget = this.#selection(options.model)
    const imageDataUrls = await resolveImageDataUrls(this.#attachment, options)
    const url = chatCompletionsUrl(screenshotTarget.config.baseURL)
    let response = await this.#post(url, options, imageDataUrls, screenshotTarget)
    let failureDetail = null
    let failureStatus = response.status

    if (!response.ok) {
      failureDetail = await response.text().catch(() => '')
      // Adaptive effort vocabulary: when the server rejects the effort VALUE
      // and names the names it supports, derive the standard-tier map from that
      // list (exact -> nearest higher -> highest lower), remember it for this
      // profile/server variant, and retry once with the mapped wire effort.
      // Discovery rides validation errors only, so it never triggers extra
      // generation or GPU work.
      const supportedEfforts = parseSupportedEfforts(response.status, failureDetail)
      if (supportedEfforts !== null) {
        const learned = buildEffortMapping(supportedEfforts)
        if (learned !== null) {
          this.#learnedEffortMaps.set(this.#variantKey(screenshotTarget.key, screenshotTarget.config), learned)
          const retryResponse = await this.#post(url, options, imageDataUrls, screenshotTarget)
          if (retryResponse.ok) {
            response = retryResponse
            failureDetail = null
            failureStatus = retryResponse.status
          } else {
            response = retryResponse
            failureDetail = await retryResponse.text().catch(() => '')
            failureStatus = retryResponse.status
          }
        }
      }
      // Adaptive field-routing fallback: a server that rejects a field name
      // (unknown / extra / not permitted) gets one retry per alternative wire
      // placement, never exposing the failure to the user unless every
      // placement fails. Only pre-response 4xx errors qualify; a context or
      // vision-budget rejection is never retried as routing.
      if (!response.ok && isFieldRejection(response.status, failureDetail)) {
        const seenBodies = new Set([JSON.stringify(buildQwenBody(options, screenshotTarget.wireModel, this.#effectiveConfig(screenshotTarget), imageDataUrls, screenshotTarget.wireModel))])
        for (const routing of FALLBACK_ROUTES) {
          const candidateConfig = this.#effectiveConfig(screenshotTarget, routing)
          const candidateBody = JSON.stringify(buildQwenBody(options, screenshotTarget.wireModel, candidateConfig, imageDataUrls, screenshotTarget.wireModel))
          if (seenBodies.has(candidateBody)) continue
          seenBodies.add(candidateBody)
          const candidateResponse = await this.#post(url, options, imageDataUrls, screenshotTarget, routing)
          if (candidateResponse.ok) {
            response = candidateResponse
            failureDetail = null
            break
          }
          failureDetail = await candidateResponse.text().catch(() => '')
          failureStatus = candidateResponse.status
          response = candidateResponse
          if (!isFieldRejection(candidateResponse.status, failureDetail)) break
        }
      }
      // A vision raw-patch budget rejection is a provider-confirmed context
      // overflow: only the canonical CONTEXT_WINDOW_EXCEEDED code lets the
      // harness's overflow recovery compact below the normal threshold and
      // retry this step instead of surfacing the failure.
      if (!response.ok) {
        const code = failureStatus === 400 && /media_budget_exceeded/.test(failureDetail ?? '')
          ? CONTEXT_WINDOW_EXCEEDED_CODE
          : PROVIDER_HTTP_ERROR_CODE
        throw new LlmError(
          `dsh-local-qol: server at ${url} returned HTTP ${failureStatus}: ${(failureDetail ?? '').slice(0, MAX_ERROR_BODY_CHARS)}`,
          code,
          { status: failureStatus },
        )
      }
    }

    if ((response.headers.get('content-type') ?? '').includes('json')) {
      yield* chunksFromCompletion(await response.json())
      return
    }

    yield* this.#streamSse(response, options, url)
  }

  /**
   * Perform the request, turning transport failures into a stable code.
   * @param url - the chat-completions endpoint.
   * @param options - the assembled request.
   * @param imageDataUrls - resolved image data URLs for the request body.
   * @param routing - optional effortField/budgetField override for a fallback attempt.
   * @returns the raw response.
   */
  /**
   * One non-blocking metadata probe: GET <baseURL>/models, look for a supported
   * efforts list, derive the standard-tier mapping, and remember it. Aborts
   * after two seconds; any failure leaves the map to the validation-error path.
   */
  #startEffortProbe(profileKey, config) {
    const variantKey = this.#variantKey(profileKey, config)
    if (this.#probedEffortKeys.has(variantKey)) return
    this.#probedEffortKeys.add(variantKey)
    const baseURL = config.baseURL.replace(/\/+$/, '')
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort() }, 2000)
    Promise.resolve()
      .then(() => this.#fetch(`${baseURL}/models`, {
        method: 'GET',
        headers: requestHeaders(attributionHeaders(), config.apiKey || undefined),
        signal: controller.signal,
      }))
      .then(async (response) => {
        if (!response || response.ok !== true || typeof response.json !== 'function') return
        const names = scanMetadataEfforts(await response.json(), config.model)
        const learned = names === null ? null : buildEffortMapping(names)
        if (learned !== null) this.#learnedEffortMaps.set(variantKey, learned)
      })
      .catch(() => { /* optional discovery: failure stays silent */ })
      .finally(() => { clearTimeout(timer) })
  }

  /**
   * Resolve the config a fallback attempt should send: the live config with an
   * optional routing override, layered with the learned effort map. Explicit
   * non-empty manual mappings always win over learned names.
   * @param routing - optional effortField/budgetField override.
   * @returns the effective config for buildQwenBody.
   */
  #effectiveConfig(selection, routing = null) {
    const base = routing === null ? selection.config : { ...selection.config, ...routing }
    const manual = Object.fromEntries(
      Object.entries(base.thinkingLevelMap ?? {}).filter(([, value]) => typeof value === 'string' && value.trim() !== ''),
    )
    // Precedence: explicit manual entries > discovered supported list (metadata
    // probe or 400 error) > built-in family hint > pass-through.
    const learned = this.#learnedEffortMaps.get(this.#variantKey(selection.key, selection.config)) ?? null
    const auto = learned ?? familyEffortHint(base.model)
    return { ...base, thinkingLevelMap: { ...auto, ...manual } }
  }

  async #post(url, options, imageDataUrls, selection, routing = null) {
    const config = this.#effectiveConfig(selection, routing)
    try {
      const headers = requestHeaders(attributionHeaders(), config.apiKey || undefined)
      // Optional session affinity hint for local or gateway backends that
      // recognize x-session-id. Ordinary chat calls and auto-review carry the
      // raw session id; auxiliary calls and requests without one omit it.
      if (
        options.sessionId !== undefined &&
        options.sessionId !== null &&
        (options.purpose === undefined || options.purpose === 'auto-review')
      ) {
        headers['x-session-id'] = String(options.sessionId)
      }
      return await this.#fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildQwenBody(options, selection.wireModel, config, imageDataUrls, selection.wireModel)),
        signal: options.signal,
      })
    } catch (cause) {
      // A caller-driven abort is the caller's own outcome, not a dead server:
      // the runtime turns it into an `aborted` finish.
      if (options.signal?.aborted) throw cause
      throw new LlmError(
        `dsh-local-qol: cannot reach the local server at ${url} (is the server running?): ${errorChain(cause)}`,
        PROVIDER_UNREACHABLE_CODE,
        { cause },
      )
    }
  }

  /**
   * Decode an SSE body into harness chunks.
   * @param response - the streaming response.
   * @param options - the assembled request, for its signal.
   * @param url - the chat-completions endpoint this stream came from.
   * @yields harness stream chunks.
   */
  async *#streamSse(response, options, url) {
    const parser = createSseParser()
    const translator = createChunkTranslator()
    const decoder = new TextDecoder()
    let done = false

    const handle = function* (payloads) {
      for (const payload of payloads) {
        if (done) return
        if (payload === '[DONE]') {
          done = true
          return
        }
        yield* translator.accept(parseFrame(payload))
      }
    }

    try {
      for await (const bytes of iterateBody(response, url)) {
        yield* handle(parser.push(decoder.decode(bytes, { stream: true })))
        if (done) break
      }
      if (!done) yield* handle(parser.flush())
      yield* translator.end()
    } catch (cause) {
      if (options.signal?.aborted || cause instanceof LlmError) throw cause
      const failure = new LlmError(
        `dsh-local-qol: local stream from ${url} ended badly: ${errorChain(cause)}`,
        PROVIDER_UNREACHABLE_CODE,
        { cause },
      )
      if (cause?.code === PROVIDER_PROTOCOL_ERROR_CODE || cause?.code === PROVIDER_ERROR_CODE) failure.code = cause.code
      throw failure
    }
  }
}

/**
 * Resolve the `data:` URL for every image block in the request — top-level
 * image blocks and the images nested in tool-result blocks — through the
 * attachment service (optional seam). A block whose bytes cannot be read
 * degrades to the text placeholder so one unreadable image never fails the
 * request.
 * @param attachment - the attachment service, or undefined.
 * @param options - the assembled request.
 * @returns a map from image block identity to its `data:` URL.
 */
async function resolveImageDataUrls(attachment, options) {
  const urls = new Map()
  if (attachment === undefined || typeof attachment.readImage !== 'function') return urls
  for (const message of options.messages ?? []) {
    for (const block of message.content ?? []) {
      const images = block.type === 'image'
        ? [block]
        : block.type === 'tool-result'
          ? (block.content ?? []).filter((inner) => inner.type === 'image')
          : []
      for (const image of images) {
        try {
          const stored = await attachment.readImage(image.attachment, options.signal)
          urls.set(image, `data:${stored.ref.mediaType};base64,${Buffer.from(stored.data).toString('base64')}`)
        } catch {
          // Unreadable image (store churn, digest mismatch): the placeholder
          // keeps the request honest about what the model will not see.
        }
      }
    }
  }
  return urls
}

/**
 * Refuse content this adapter cannot project onto the wire, before any wire
 * traffic: an image on the assistant side has no representation, and an
 * unknown merge-extensible block type must not be silently dropped.
 * @param options - the assembled request.
 */
function assertRepresentable(options) {
  for (const message of options.messages ?? []) {
    if (message.role === 'assistant') {
      for (const block of message.content ?? []) {
        if (block.type === 'image') {
          throw new LlmError(
            'dsh-local-qol: assistant messages cannot carry image blocks to the local server',
            UNSUPPORTED_CONTENT_CODE,
          )
        }
        if (block.type !== 'text' && block.type !== 'reasoning' && block.type !== 'tool-call') {
          throw new LlmError(
            `dsh-local-qol: cannot send an assistant "${block.type}" content block`,
            UNSUPPORTED_CONTENT_CODE,
          )
        }
      }
      continue
    }
    for (const block of message.content ?? []) {
      // Tool-roster updates ride developer messages as tool-addition /
      // tool-removal blocks; the wire renders them as a factual text note.
      if (message.role === 'developer' && (block.type === 'text' || block.type === 'tool-addition' || block.type === 'tool-removal')) continue
      // A reasoning block on a non-assistant message is context, not wire
      // content: the projection drops it (subagent-settled notices embed the
      // child's closing thinking; compaction checkpoints can carry the
      // summarizer's).
      if (block.type === 'text' || block.type === 'image' || block.type === 'tool-result' || block.type === 'reasoning') continue
      throw new LlmError(
        `dsh-local-qol: cannot send a "${block.type}" content block to the local server`,
        UNSUPPORTED_CONTENT_CODE,
      )
    }
  }
}

/**
 * Iterate a response body as byte chunks, refusing a body-less response
 * instead of silently yielding an empty stream.
 * @param response - the streaming response.
 * @param endpoint - endpoint for the diagnostic.
 * @yields raw byte chunks.
 */
async function* iterateBody(response, endpoint) {
  if (!response.body) {
    throw new LlmError(
      `dsh-local-qol: server at ${endpoint} returned no response body`,
      PROVIDER_UNREACHABLE_CODE,
    )
  }
  yield* response.body
}
