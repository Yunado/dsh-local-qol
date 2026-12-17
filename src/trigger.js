/**
 * Compaction-trigger geometry shared by the host backend and the browser tab.
 *
 * A trigger is an independent token count, never a percentage that rewrites
 * the output cap. Auto derives it per profile from the context window and the
 * output cap: keep the largest reserve among 15% of the window, a 16k floor
 * scaled to at most a quarter of small windows, and the output cap plus its
 * wall guard. Manual lets the user pin an exact token count below the same
 * safety ceiling. The legacy percent field stays a read-only compatibility
 * path for existing profiles and is converted to its old effective token
 * count when the tab opens it.
 *
 * @module dsh-local-qol/trigger
 */

/** Answer-room reserve shared with the settings guard. */
export const TEXT_RESERVE_TOKENS = 8192

/** Minimum wall guard, so tiny windows still keep something. */
export const WALL_GUARD_MIN_TOKENS = 1024

/** Fallback wall guard when geometry is missing or invalid. */
export const WALL_GUARD_FALLBACK_TOKENS = 10000

/** Auto trigger keeps this share of the window free at minimum (OpenCode-style). */
export const AUTO_RESERVE_SHARE = 0.15

/** Small windows scale the default 16k reserve floor down to this share. */
export const AUTO_SMALL_RESERVE_SHARE = 0.25

/** Default reserve floor for normal windows; smaller windows cap it at 25%. */
export const AUTO_RESERVE_FLOOR_TOKENS = 16384

/**
 * The linear safety wiggle above the output cap, identical to the backend's
 * `headroomTokens`: a quarter of the cap, clamped to a quarter of the
 * remaining window and floored at 1024.
 * @param windowTokens - context window.
 * @param outputTokens - output cap.
 * @returns guard tokens.
 */
export function wallGuardTokens(windowTokens, outputTokens) {
  if (!Number.isInteger(windowTokens) || windowTokens <= 0
    || !Number.isInteger(outputTokens) || outputTokens < 0 || windowTokens <= outputTokens) {
    return WALL_GUARD_FALLBACK_TOKENS
  }
  const room = Math.min(
    Math.floor(outputTokens / 4),
    Math.floor((windowTokens - outputTokens) / 4),
  )
  return Math.max(WALL_GUARD_MIN_TOKENS, room)
}

/**
 * Auto trigger geometry for one profile. The reserve is the biggest of:
 * 15% of the window, a 16k floor scaled down to 25% on small windows, and the
 * output cap plus wall guard. The trigger is `window - reserve`; it is also at
 * or below the engine's hard safe ceiling `window - output - guard`.
 * @param windowTokens - context window.
 * @param outputTokens - output cap.
 * @returns geometry object; `trigger` can be non-positive when geometry is impossible.
 */
export function autoCompactTriggerTokens(windowTokens, outputTokens) {
  const guardTokens = wallGuardTokens(windowTokens, outputTokens)
  const reserveShareTokens = Math.ceil(windowTokens * AUTO_RESERVE_SHARE)
  const reserveFloorTokens = Math.min(AUTO_RESERVE_FLOOR_TOKENS, Math.ceil(windowTokens * AUTO_SMALL_RESERVE_SHARE))
  const reserveTokens = Math.max(reserveShareTokens, reserveFloorTokens, outputTokens + guardTokens)
  const safeMaxTokens = windowTokens - outputTokens - guardTokens
  const triggerTokens = windowTokens - reserveTokens
  return {
    guardTokens,
    reserveTokens,
    reserveShareTokens,
    reserveFloorTokens,
    safeMaxTokens,
    triggerTokens,
  }
}

/**
 * Convert a legacy `compactThresholdPct` setting to the old effective token
 * trigger it actually produced. Keeps saved profiles behavior-identical when
 * the tab opens them as manual token values.
 * @param windowTokens - context window.
 * @param outputTokens - output cap.
 * @param pct - legacy integer percent 50..99.
 * @returns effective token count, or undefined for invalid inputs.
 */
export function legacyCompactTriggerTokens(windowTokens, outputTokens, pct) {
  if (!Number.isInteger(windowTokens) || windowTokens <= 0
    || !Number.isInteger(outputTokens) || outputTokens < 0 || windowTokens <= outputTokens
    || !Number.isInteger(pct) || pct < 50 || pct > 99) {
    return undefined
  }
  const guardTokens = wallGuardTokens(windowTokens, outputTokens)
  const safeMaxTokens = windowTokens - outputTokens - guardTokens
  return Math.floor(Math.min((windowTokens * pct) / 100, safeMaxTokens))
}

/**
 * Trigger percent of the window, to one decimal place for display.
 * @param triggerTokens - chosen token trigger.
 * @param windowTokens - context window.
 * @returns formatted percent text without the % sign, or empty string.
 */
export function triggerPercentText(triggerTokens, windowTokens) {
  if (!Number.isFinite(triggerTokens) || !Number.isInteger(windowTokens) || windowTokens <= 0) return ''
  const pct = (triggerTokens * 100) / windowTokens
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

/**
 * Whether a trigger is in the non-blocking early-warning band below 50% of
 * the window. A positive trigger at 50% or above is normal.
 * @param triggerTokens - token trigger.
 * @param windowTokens - context window.
 * @returns true for a valid positive trigger under half the window.
 */
export function triggerIsEarly(triggerTokens, windowTokens) {
  return Number.isInteger(triggerTokens) && triggerTokens > 0
    && Number.isInteger(windowTokens) && windowTokens > 0
    && triggerTokens * 2 < windowTokens
}

/** Trim a one-decimal string's trailing `.0`. */
function trimDecimal(text) {
  return text.endsWith('.0') ? text.slice(0, -2) : text
}

/** Approximate trigger size for the compact status line (`~891.3K`, `~1.8M`). */
function approxTriggerText(tokens) {
  if (tokens < 1000) return `~${tokens}`
  if (tokens >= 1000000) {
    const m = Math.round((tokens / 1000000) * 10) / 10
    return `~${trimDecimal(m.toFixed(1))}M`
  }
  const k = Math.round((tokens / 1000) * 10) / 10
  return `~${trimDecimal(k.toFixed(1))}K`
}

/** Window size for the compact status line (`1048576 -> 1M`, `131072 -> 131K`). */
function windowStatusText(windowTokens) {
  if (windowTokens < 1000) return String(windowTokens)
  if (windowTokens >= 1000000) {
    const m = Math.round((windowTokens / 1000000) * 10) / 10
    return `${trimDecimal(m.toFixed(1))}M`
  }
  if (windowTokens < 100000) return `${trimDecimal((windowTokens / 1000).toFixed(1))}K`
  return `${Math.round(windowTokens / 1000)}K`
}

/**
 * Compact trigger status, e.g. `85% · ~891.3K / 1M`.
 * @param triggerTokens - chosen trigger token count.
 * @param windowTokens - context window.
 * @returns status text, or empty string for invalid values.
 */
export function compactTokenStatus(triggerTokens, windowTokens) {
  if (!Number.isInteger(triggerTokens) || triggerTokens < 0
    || !Number.isInteger(windowTokens) || windowTokens <= 0) return ''
  const pct = triggerPercentText(triggerTokens, windowTokens)
  return `${pct}% · ${approxTriggerText(triggerTokens)} / ${windowStatusText(windowTokens)}`
}
