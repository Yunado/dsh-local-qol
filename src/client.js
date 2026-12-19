/**
 * Browser half: the localized "Local LLM / 本地模型" settings tab.
 *
 * One page in the host's settings dialog, beside the other sections. It
 * reads and writes the plugin's user-settings namespace through the settings
 * Remote: `describe()` for the current value, revision, and writability;
 * `update()` with the held revision for a write, folding the answered view
 * back so a concurrent editor (the settings document on disk, another
 * browser) is surfaced as a conflict and re-read, never silently overwritten.
 *
 * Styled the way the host's own settings sections are: the shared
 * `@deepseek-ai/dsh-client-ui-primitives` controls (Button, Input, Switch,
 * Tooltip) and the `--dsw-alias-*` design tokens; the page sheet is
 * `client.css` (`qol-` prefixed classes, no CSS Modules) which the browser
 * entry (`client-entry.js`) installs as a `<style>` tag and replaces in place
 * on a hot plugin update.
 *
 * The source is `React.createElement` (no JSX) and is built by
 * `scripts/build-client.mjs` (esbuild entry `src/client-entry.js`, `react`
 * and the primitives package left external, the module table supplies both
 * identities) into the DSH client-module format, a self-registering classic
 * script committed as `lib/client.js`. The primary card is the single server
 * form (server URL + model); the Advanced fold carries the API key, Effort
 * control, window caps, effort mapping and compaction controls.
 *
 * @module dsh-local-qol/client
 */
import * as React from 'react'
import { Button, Input, StateDot, Switch, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import {
  TEXT_RESERVE_TOKENS,
  autoCompactTriggerTokens,
  compactTokenStatus,
  legacyCompactTriggerTokens,
  triggerIsEarly,
  triggerPercentText,
  wallGuardTokens,
} from './trigger.js'

/** The settings namespace this tab edits: the plugin row's profile-entry id. The row id stays the legacy `qwen38` so deployed profiles and provider routes keep resolving; the UI and preset are generalized. */
const NS = 'qwen38'

/** Session-bound agent preset id whose card name is Local mode. */
const PRESET_ID = 'qwen38'

/** Experimental reviewer controls: inherit keeps the caller's effort, off disables thinking. */
export const REVIEW_EFFORTS = Object.freeze(['inherit', 'off', 'low', 'medium', 'high', 'max'])

/** Password-reveal icons: an open eye while revealed, a slashed eye while concealed. */
const EYE_OPEN = React.createElement('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', ariaHidden: true },
  React.createElement('path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z' }),
  React.createElement('circle', { cx: 12, cy: 12, r: 3 }))
const EYE_CLOSED = React.createElement('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', ariaHidden: true },
  React.createElement('path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.17 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24' }),
  React.createElement('line', { x1: 1, y1: 1, x2: 23, y2: 23 }))

const COPY = {
  en: {
    title: 'Local LLM',
    intro: 'Manage local or remote OpenAI-compatible model profiles.',
    localPresetActive: 'Local mode is the current default agent preset. New sessions use it.',
    localPresetOther: 'Local mode is available, but the current default agent preset is "{default}". New sessions use {default}; select Local mode on the Agent presets page to enable it.',
    localPresetUnknown: 'The current default agent preset could not be read. Check the badge on the Agent presets page.',
    localPresetMissing: 'Local mode is not registered in the current preset roster. Reinstall or update the plugin, then restart dsh web.',
    addProfile: 'Add local profile',
    edit: 'Edit',
    remove: 'Delete',
    defaultProfile: 'Default',
    deleteConfirm: 'Delete this profile? Sessions using this model will need to switch to another model.',
    deleteConfirmYes: 'Delete',
    cancel: 'Cancel',
    profileSaved: 'Profile saved',
    profileDeleted: 'Profile deleted',
    invalidIdentity: 'Server URL and model must not be empty.',
    advanced: 'Advanced settings',
    baseURL: 'Server base URL',
    baseURLHint: 'OpenAI-compatible API URL, usually ending in /v1.',
    baseURLV1Warning: 'This URL does not end in /v1. Most OpenAI-compatible servers expose chat completions under /v1; requests use the address as entered.',
    model: 'Model',
    modelHint: 'Server model id; also used as the profile card and selector name.',
    customMap: 'Manual effort mapping',
    customMapAuto: 'Automatic: picks effort names the server supports.',
    customMapHint: 'Off: picks effort names the server supports. On: the top row is the levels shown in DSH; the inputs below are the names sent to the model. Blank keeps the level name. The selected level\'s own budget still applies.',
    mapLevel: 'Level',
    mapSendAs: 'Wire value',
    effortControl: 'Thinking budget cap',
    effortControlHint: 'Controls only whether the selected tier\'s reasoning budget cap is sent; when off, thinking stays enabled and is bounded only by the output cap.',
    effortControlOff: 'Off: no thinking budget cap is sent; thinking is bounded only by the output cap.',
    customMapEnable: 'Set sent names manually',
    apiKey: 'API key',
    apiKeyOptional: 'Optional',
    apiKeyHint: 'Leave empty when the server needs no authentication.',
    revealKey: 'Reveal stored key',
    concealKey: 'Conceal stored key',
    window: 'Context window and output',
    contextWindow: 'Context window',
    maxTokens: 'Output cap',
    thinking: 'Thinking budgets',
    summarizeImages: 'Keep images in summaries',
    summarizeHint: 'Off strips images in the summarizer prefill to text placeholders; recommended when vision is offloaded to CPU.',
    keepTurns: 'Keep recent reasoning',
    keepTurnsHint: 'Only thinking from the most recent assistant turns is kept in the summarizer prefill. Visible answers and tool calls are unchanged; 0 = off (all thinking stripped).',
    toolChars: 'Tool result cap (0 = off)',
    experimentalReview: 'Experimental reviewer controls',
    reviewEnableHint: 'Off by default. Turn on to reveal reviewer-only controls and initialize the output cap at 4096; defaults stay unchanged until then. Applies only to auto-review requests through this profile; ordinary chat is unaffected.',
    reviewMaxTokens: 'Reviewer output cap',
    reviewMaxTokensHint: 'Experimental output cap for auto-review requests through this profile, including hidden thinking and final JSON. Turning experimental reviewer controls on initializes this field to 4096; edit it to tune or clear to 0 to lift the cap. Reaching the cap makes review fail closed and the tool does not execute.',
    reviewEffort: 'Reviewer reasoning effort',
    reviewEffortHint: 'Experimental reviewer reasoning effort for auto-review requests through this profile only. Inherit keeps the profile default; Off disables reviewer thinking; other tiers use this profile\'s mapping and budgets. Lower effort may reduce review accuracy.',
    reviewEffortOptions: ['Inherit', 'Off', 'Low', 'Medium', 'High', 'Max'],
    save: 'Save',
    saving: 'Saving…',
    saved: 'Saved',
    loading: 'Loading…',
    notFound: 'This plugin has not registered a settings section on the host side (restart DSH web after installing the plugin, then reopen this page).',
    conflict: 'Someone else changed these settings while you were editing. Your edits were discarded; the latest values are shown.',
    invalidNumber: 'Every number field must be a positive whole number.',
    invalidReviewMax: 'Reviewer output cap must be blank or a positive whole number (0 = off).',
    invalidReviewSetup: 'With experimental reviewer controls on, set a positive output cap or choose a reviewer effort other than Inherit, or switch the controls off.',
    invalidTrim: 'Keep-turns and tool-result cap must be non-negative whole numbers (0 = off).',
    compactTrigger: 'Compaction trigger',
    compactTriggerManual: 'Manual trigger',
    compactTriggerHint: 'Auto reserves the largest of 15% of the context window, a 16k floor scaled down to 25% on small windows, and the output cap plus guard; the remainder is the trigger. The manual slider spans 1..context window − output cap − guard; the value on its right is that Slider max. Other fields stay unchanged.',
    compactTriggerMax: 'Slider max {max} tokens',
    compactTriggerEarly: 'Compaction starts at only {pct}% of the context window (under 50%), which may happen very often. Lower the output cap, raise the context window, or move the trigger later.',
    invalidTriggerTokens: 'Trigger must be a positive whole number of tokens.',
    triggerTooHigh: 'For this context window and output cap, the trigger can be at most {max} tokens.',
    triggerNoRoom: 'Output cap and safety guard leave no input room in this context window. Lower the output cap or raise the context window.',
    budgetCapLine: '{line}: {term} ({budget}) leaves only {room} tokens of the output cap {cap} for the answer; at least 8192 must stay free (thinking and answers share the cap). Lower that budget or raise that line\'s cap.',
    remoteError: 'Settings request failed: ',
  },
  zh: {
    title: '本地模型',
    intro: '管理本机或远程的 OpenAI 兼容模型配置。',
    localPresetActive: 'Local mode 是当前默认的 Agent 预设，新会话会使用它。',
    localPresetOther: 'Local mode 可用，但当前默认的 Agent 预设是 "{default}"。新会话会使用 {default}；在 Agent 预设页选择 Local mode 即可启用。',
    localPresetUnknown: '暂时读不到当前默认的 Agent 预设，请以 Agent 预设页的徽标为准。',
    localPresetMissing: '当前 preset 名册中没有注册 Local mode。请重装或更新插件后重启 dsh web。',
    addProfile: '添加本地配置',
    edit: '编辑',
    remove: '删除',
    defaultProfile: '默认配置',
    deleteConfirm: '删除这个配置？使用该模型的会话需要另选模型。',
    deleteConfirmYes: '删除',
    cancel: '取消',
    profileSaved: '配置已保存',
    profileDeleted: '配置已删除',
    invalidIdentity: '服务器地址和模型不能为空。',
    advanced: '高级设置',
    baseURL: '服务器地址',
    baseURLHint: 'OpenAI 兼容 API 地址，通常以 /v1 结尾。',
    baseURLV1Warning: '这个地址不以 /v1 结尾。多数 OpenAI 兼容服务在 /v1 下提供聊天接口；请求按所填地址原样发送。',
    model: '模型',
    modelHint: '服务端的模型 ID，同时用作配置卡片和选择器名称。',
    customMap: '手动 Effort 映射',
    customMapAuto: '自动：按服务器支持情况选择发送名。',
    customMapHint: '关：按服务器支持情况自动选择发送名。开：上排是 DSH 显示的档位，下排输入框是发给模型的发送名；留空沿用档位名。预算仍取所选档位自己的预算。',
    mapLevel: '档位',
    mapSendAs: '实际发送',
    effortControl: '思考预算上限',
    effortControlHint: '只控制该档思考预算上限是否发送；关闭时思考仍开启，只受输出上限约束。',
    effortControlOff: '关：不发思考预算上限，思考只受输出上限约束。',
    customMapEnable: '手动指定发送名',
    apiKey: 'API 密钥',
    apiKeyOptional: '可留空',
    apiKeyHint: '服务端无需认证时留空即可。',
    revealKey: '显示已保存的密钥',
    concealKey: '隐藏已保存的密钥',
    window: '上下文窗口与输出',
    contextWindow: '上下文窗口',
    maxTokens: '输出上限',
    thinking: '思考预算',
    summarizeImages: '摘要保留图片',
    summarizeHint: '关闭时摘要预填充里的图片替换为文本占位符；视觉模型卸载到 CPU 时推荐使用。',
    keepTurns: '保留近期思考',
    keepTurnsHint: '摘要预填充只保留最近这些助手轮的思考内容；可见回答和工具调用不受影响；0 = 关，全部不保留。',
    toolChars: '工具结果上限（0 = 关）',
    experimentalReview: '实验性评审器设置',
    reviewEnableHint: '默认关闭。打开后显示 reviewer 专用设置，并把评审器输出上限初始为 4096；打开前保持原有行为。只作用于本配置的 auto-review 请求，普通聊天不受影响。',
    reviewMaxTokens: '评审器输出上限',
    reviewMaxTokensHint: '实验性的 auto-review 输出上限，含隐藏思考与最终 JSON。打开实验性评审器设置时此字段初始为 4096，可修改；清空或填 0 解除输出帽。触到上限时评审 fail closed，工具不执行。',
    reviewEffort: '评审器推理档位',
    reviewEffortHint: '实验性的 reviewer reasoning effort，只覆盖本配置的 auto-review 请求。沿用 = 保持配置默认；关闭 = reviewer 不思考；其他档位沿用本配置的映射与预算。较低档位可能降低评审准确性。',
    reviewEffortOptions: ['沿用', '关闭', 'Low', 'Medium', 'High', 'Max'],
    save: '保存',
    saving: '保存中…',
    saved: '已保存',
    loading: '加载中…',
    notFound: '宿主还没有注册这个插件的设置页。安装或更新插件后重启 DSH web，再重新打开本页。',
    conflict: '有人在你编辑时修改了这些设置。你的改动已丢弃，当前显示的是最新值。',
    invalidNumber: '所有数字字段必须是正整数。',
    invalidReviewMax: '评审输出上限必须留空，或填正整数（0 = 关闭）。',
    invalidReviewSetup: '已打开实验性评审器设置时，必须设置正的评审器输出上限，或选择“沿用”以外的评审器推理档位；否则把开关关闭。',
    invalidTrim: '保留轮数与工具结果上限必须是非负整数（0 = 关）。',
    compactTrigger: '压缩触发点',
    compactTriggerManual: '手动触发点',
    compactTriggerHint: '自动会先在上下文窗口里留出空间：窗口的 15%、最高 16k 且小窗口按 25% 缩小的下限、输出上限+护栏，取三者最大值，余下就是触发点。手动滑杆范围 1..上下文窗口−输出上限−护栏；右侧“滑杆上限”就是该最大值。其他字段不会跟着改。',
    compactTriggerMax: '滑杆上限 {max} tokens',
    compactTriggerEarly: '压缩会在上下文窗口仅用到 {pct}% 时开始（低于 50%），可能会很频繁。可降低输出上限、增大上下文窗口，或把触发点调晚。',
    invalidTriggerTokens: '触发点必须是大于 0 的整数 token。',
    triggerTooHigh: '当前上下文窗口和输出上限下，触发点最多为 {max} tokens。',
    triggerNoRoom: '输出上限和安全护栏占满了上下文窗口，没有输入空间。请降低输出上限或增大上下文窗口。',
    budgetCapLine: '{line} 线：{term}（{budget}）在输出上限 {cap} 下只给回答留了 {room} tokens，至少需保留 8192（思考和回答共用该上限）。请下调该预算或提高该线上限。',
    remoteError: '设置请求失败：',
  },
}

/**
 * The StateDot state of the Local mode preset status line.
 * @param status - `{ hasLocalPreset, localIsDefault, defaultPreset }` or null/undefined when unreadable.
 * @returns `'done'` when Local mode is default, `'warning'` when another preset is default or Local mode is absent, else `'idle'`.
 */
export function localPresetStatusState(status) {
  if (status === undefined || status === null) return 'idle'
  if (status.localIsDefault === true) return 'done'
  if (status.hasLocalPreset === false) return 'warning'
  if (typeof status.defaultPreset === 'string' && status.defaultPreset !== '') return 'warning'
  return 'idle'
}

/**
 * The status sentence for the Local mode preset wiring line.
 * @param status - `{ hasLocalPreset, localIsDefault, defaultPreset }` or null/undefined when unreadable.
 * @param t - the active locale copy.
 * @returns the localized status sentence.
 */
export function localPresetStatusCopy(status, t) {
  if (status === undefined || status === null) return t.localPresetUnknown
  if (status.hasLocalPreset === false) return t.localPresetMissing
  if (status.localIsDefault === true) return t.localPresetActive
  if (typeof status.defaultPreset === 'string' && status.defaultPreset !== '') {
    return t.localPresetOther.replaceAll('{default}', status.defaultPreset)
  }
  return t.localPresetUnknown
}

/** One editable field row: the host field pattern, a 12px label over a control. */
function Field({ label, help, children }) {
  return React.createElement('div', { className: 'qol-field' },
    React.createElement('div', { className: 'qol-fieldHead' },
      React.createElement('label', { className: 'qol-fieldLabel' }, label),
      help === undefined ? null : React.createElement(Help, { text: help }),
    ),
    children)
}

/** Inline `?` help dot: official Models editor helpButton + portal Tooltip. */
function Help({ text }) {
  return React.createElement(Tooltip, {
    label: text,
    side: 'right',
    delayMs: 0,
    focusDelayMs: 0,
    portal: true,
    openOnClick: true,
  },
    React.createElement('button', {
      type: 'button',
      className: 'qol-help',
      'aria-label': text,
    }, '?'))
}

/**
 * Digit-only onChange for the numeric fields: strips anything that is not a
 * 0-9 character as it is typed (covers typing and paste), so an input never
 * holds text the save-time integer check would reject.
 * @param setValue - receives the filtered value.
 * @returns the onChange handler.
 */
function digitsOnly(setValue) {
  return (e) => { setValue(e.target.value.replace(/\D/g, '')) }
}

/**
 * The built-in window defaults per dialect, mirroring `resolveConfig`: a
 * starter 128K context with a 32K output cap on every line, numbers a fresh
 * local server can host (users raise them to match the real server context).
 */
const LINE_WINDOW_DEFAULTS = Object.freeze({
  ninfer: { contextWindow: 131072, maxTokens: 32768 },
  llamacpp: { contextWindow: 131072, maxTokens: 32768 },
  tabbyapi: { contextWindow: 131072, maxTokens: 32768 },
  omlx: { contextWindow: 131072, maxTokens: 32768 },
})

/**
 * Backwards-compatible exported guard wrapper for tests/tooling; geometry now
 * lives in `trigger.js`, shared with the backend.
 * @param windowTokens - context window.
 * @param outputTokens - output cap.
 * @returns wall-guard tokens.
 */
export function compactionWallGuardTokens(windowTokens, outputTokens) {
  return wallGuardTokens(windowTokens, outputTokens)
}

/**
 * The answer-room guard for one line, judging the numbers as given (the tab
 * passes the values a save WOULD write, never a stale parked copy): the first
 * budget that breaks `budget + TEXT_RESERVE_TOKENS <= cap`, or null when all
 * keep the answer's room.
 * @param capText - the line's output cap (draft string).
 * @param budgetPairs - [{ term, text }] in check order (efforts, then the default).
 * @returns { term, budget, cap, room } for the first violation, or null.
 */
export function findBudgetCapViolation(capText, budgetPairs) {
  const cap = Number.parseInt(capText, 10)
  if (!Number.isInteger(cap) || cap <= 0) return null
  for (const { term, text } of budgetPairs) {
    const budget = Number.parseInt(text, 10)
    if (!Number.isInteger(budget)) continue
    if (budget + TEXT_RESERVE_TOKENS > cap) return { term, budget, cap, room: cap - budget }
  }
  return null
}

/** The guard's budget pairs of one draft record (flat top or parked line). */
export function budgetPairsOf(record) {
  const defaultBudget = record.defaultBudget ?? record.defaultThinkingBudget
  return [
    { term: 'low', text: record.low },
    { term: 'medium', text: record.medium },
    { term: 'high', text: record.high },
    { term: 'max', text: record.max },
    { term: 'defaultThinkingBudget', text: defaultBudget },
  ]
}

const EFFORT_TIERS = ['low', 'medium', 'high', 'xhigh', 'max']

/** Normalize a persisted thinkingLevelMap into the five editable fields; identity overrides show as blank. */
function effortMapOf(map) {
  const src = map !== null && typeof map === 'object' ? map : {}
  const pick = (tier) => (typeof src[tier] === 'string' ? src[tier] : '')
  const out = { low: pick('low'), medium: pick('medium'), high: pick('high'), xhigh: pick('xhigh'), max: pick('max') }
  // Legacy top-only maps: the old top tier was xhigh, now max inherits it.
  if (out.max === '' && out.xhigh !== '') out.max = out.xhigh
  for (const tier of ['low', 'medium', 'high', 'max']) {
    if (out[tier] === tier) out[tier] = ''
  }
  return out
}

/** The sparse thinkingLevelMap to persist (empty values mean pass-through). */
export function effortMapObject(map) {
  const out = {}
  for (const tier of EFFORT_TIERS) {
    const value = String(map?.[tier] ?? '').trim()
    if (value !== '') out[tier] = value
  }
  return out
}

/** The suggested wire-tier map for a line, picked from its configured model id. */
export function suggestedEffortMap(model) {
  const m = String(model ?? '').toLowerCase()
  if (m.includes('deepseek')) return { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' }
  if (m.includes('qwen4')) return { low: 'low', medium: 'high', high: 'high', xhigh: 'xhigh', max: 'xhigh' }
  if (m.includes('minimax')) return { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' }
  if (m.includes('glm')) return { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' }
  if (m.includes('qwen3.8') || m.includes('qwen3-8') || m.includes('qwen3_8')) {
    return { low: 'low', medium: 'medium', high: 'xhigh', xhigh: 'xhigh', max: 'xhigh' }
  }
  return { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' }
}

/**
 * Pull the editable draft out of a namespace view's resolved value.
 *
 * One unified server form: the top level IS the server (base URL, model,
 * window, budgets, trim knobs, trigger percent); the dialect is a single
 * selector choosing where the thinking fields ride on the wire. Per-dialect
 * `lines` records from older saved sections are no longer shown or migrated;
 * the top-level values already carry the active line's state on every save.
 * @param value - the namespace view's resolved value.
 * @returns the flat draft for the tab's inputs.
 */
export function toDraft(value) {
  const dialect = value?.dialect ?? 'llamacpp'
  const d = LINE_WINDOW_DEFAULTS[dialect] ?? LINE_WINDOW_DEFAULTS.llamacpp
  const src = value ?? {}
  const budget = src.thinkingBudgets ?? {}
  const summarize = src.summarize ?? {}
  const legacyTop = budget.xhigh !== undefined && budget.max === undefined
  // Wire routing: the server's accepted field placement. A saved explicit
  // value wins; absent/empty falls back to the legacy dialect's historical
  // placement so older profiles behave byte-identically.
  const effortField = typeof src.effortField === 'string' && src.effortField !== ''
    ? src.effortField
    : dialect === 'llamacpp' ? 'kwargs' : 'top'
  const budgetField = typeof src.budgetField === 'string' && src.budgetField !== ''
    ? src.budgetField
    : dialect === 'omlx' ? 'thinking_budget' : 'reasoning_budget_tokens'
  const windowTokens = Number.parseInt(String(src.contextWindow ?? d.contextWindow), 10)
  const outputTokens = Number.parseInt(String(src.maxTokens ?? d.maxTokens), 10)
  const autoGeometry = autoCompactTriggerTokens(windowTokens, outputTokens)
  let triggerAuto = true
  let triggerTokens = autoGeometry.triggerTokens > 0 ? String(autoGeometry.triggerTokens) : ''
  // Explicit auto wins over legacy/manual fields. Otherwise a manual token
  // count wins, then an old saved percent is converted to the effective token
  // it actually produced (keeps existing profiles behavior-identical).
  if (src.compactTriggerAuto !== true) {
    const explicitTokens = Number.isInteger(src.compactTriggerTokens) && src.compactTriggerTokens > 0
      ? src.compactTriggerTokens
      : undefined
    const legacyPct = Number.isInteger(src.compactThresholdPct) && src.compactThresholdPct >= 50 && src.compactThresholdPct <= 99
      ? src.compactThresholdPct
      : undefined
    if (explicitTokens !== undefined) {
      triggerAuto = false
      triggerTokens = String(explicitTokens)
    } else if (legacyPct !== undefined) {
      const legacy = legacyCompactTriggerTokens(windowTokens, outputTokens, legacyPct)
      triggerAuto = false
      triggerTokens = Number.isInteger(legacy) && legacy > 0 ? String(legacy) : ''
    }
  }
  const reviewCap = Number.isInteger(src.reviewMaxTokens) && src.reviewMaxTokens > 0
    ? String(src.reviewMaxTokens)
    : ''
  const reviewEffort = REVIEW_EFFORTS.includes(src.reviewEffort) ? src.reviewEffort : 'inherit'
  return {
    dialect,
    effortField,
    budgetField,
    baseURL: src.baseURL ?? '',
    model: src.model ?? '',
    apiKey: src.apiKey ?? '',
    contextWindow: String(src.contextWindow ?? d.contextWindow),
    maxTokens: String(src.maxTokens ?? d.maxTokens),
    low: String(budget.low ?? 2048),
    medium: String(budget.medium ?? 4096),
    high: String(budget.high ?? (legacyTop ? budget.xhigh : 8192)),
    xhigh: String(budget.xhigh ?? 16384),
    max: String(budget.max ?? (legacyTop ? budget.xhigh : 16384)),
    effortMap: effortMapOf(src.thinkingLevelMap),
    defaultBudget: String(src.defaultThinkingBudget ?? 16384),
    defaultEffort: typeof src.defaultEffort === 'string' && src.defaultEffort !== ''
      ? (src.defaultEffort === 'xhigh' ? 'max' : src.defaultEffort)
      : 'medium',
    effortControl: src.effortControl !== false,
    reviewEnabled: reviewCap !== '' || reviewEffort !== 'inherit',
    reviewMaxTokens: reviewCap,
    reviewEffort,
    images: summarize.images ?? 'keep',
    keepTurns: String(summarize.keepTurns ?? 5),
    toolChars: String(summarize.toolChars ?? 2000),
    triggerAuto,
    triggerTokens,
  }
}
/**
 * Build the sparse settings patch a save writes: the flat draft IS the single
 * server form, and `line` is explicitly cleared so a legacy per-dialect block
 * selector from an older profile can no longer override the top-level fields
 * the UI just edited. `lines` records themselves stay untouched (ignored once
 * the selector is empty).
 * @param draft - the validated tab draft.
 * @returns the settings patch.
 */
export function toSavePatch(draft) {
  const map = effortMapObject(draft.effortMap)
  const reviewEnabled = draft.reviewEnabled === undefined
    ? reviewControlsActive(draft)
    : draft.reviewEnabled === true
  const reviewCap = reviewEnabled ? String(draft.reviewMaxTokens ?? '').trim() : ''
  const reviewEffort = reviewEnabled && REVIEW_EFFORTS.includes(draft.reviewEffort)
    ? draft.reviewEffort
    : 'inherit'
  return {
    // Empty the legacy line selector: the backend reads `lines[line]` over
    // the top level while it is set, which would hide UI saves. The block
    // records stay in the document but stop being consulted.
    line: '',
    dialect: draft.dialect,
    effortField: draft.effortField,
    budgetField: draft.budgetField,
    baseURL: draft.baseURL,
    model: draft.model,
    // One model field in the UI; the selector name stays the model id (the
    // config key remains available to patch/env profiles and is cleared here).
    displayName: '',
    apiKey: draft.apiKey,
    contextWindow: Number.parseInt(draft.contextWindow, 10),
    maxTokens: Number.parseInt(draft.maxTokens, 10),
    thinkingBudgets: {
      low: Number.parseInt(draft.low, 10),
      medium: Number.parseInt(draft.medium, 10),
      high: Number.parseInt(draft.high, 10),
      // Legacy alias key: mirror max so older profiles' hidden xhigh slot
      // follows the exposed max tier instead of retaining a stale high cap.
      xhigh: Number.parseInt(draft.max, 10),
      max: Number.parseInt(draft.max, 10),
    },
    defaultThinkingBudget: Number.parseInt(draft.defaultBudget, 10),
    defaultEffort: draft.defaultEffort,
    effortControl: draft.effortControl,
    reviewMaxTokens: reviewCap === ''
      ? 0
      : Number.parseInt(reviewCap, 10),
    reviewEffort,
    // Sparse update writes every exposed key explicitly (empty = no manual
    // override) so deep-merge cannot leave stale entries behind; the hidden
    // legacy xhigh slot is always cleared.
    thinkingLevelMap: { low: map.low ?? '', medium: map.medium ?? '', high: map.high ?? '', xhigh: '', max: map.max ?? '' },
    summarize: {
      images: draft.images,
      keepTurns: Number.parseInt(draft.keepTurns, 10),
      toolChars: Number.parseInt(draft.toolChars, 10),
    },
    compactTriggerAuto: draft.triggerAuto,
    compactTriggerTokens: draft.triggerAuto ? 0 : Number.parseInt(draft.triggerTokens, 10),
  }
}

/**
 * Build one custom profile record (the same knobs as the top-level form,
 * without the legacy `line` selector). The dict key is the profile's stable
 * model-routing id; this record carries the editable server fields.
 * @param draft - validated profile draft.
 * @returns the profile value written under `profiles[id]`.
 */
export function toProfileRecord(draft) {
  const { line: _line, ...record } = toSavePatch(draft)
  return record
}

/**
 * Draft for a newly added profile: factory starter geometry/budgets, budget
 * cap on, automatic mapping off, and blank identity fields for the user.
 * @returns a fresh draft.
 */
export function newProfileDraft() {
  const base = toDraft({ dialect: 'llamacpp', effortField: 'top', budgetField: 'reasoning_budget_tokens' })
  return {
    ...base,
    baseURL: '',
    model: '',
    apiKey: '',
    effortControl: true,
    effortMap: { low: '', medium: '', high: '', max: '', xhigh: '' },
  }
}

/**
 * Whether a server URL triggers the non-blocking /v1 reminder. Custom paths
 * remain allowed; only the common OpenAI-compatible endpoint suffix is warned.
 * @param value - base URL text.
 * @returns true when a non-empty URL path does not end in /v1.
 */
export function baseURLMissingV1(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text === '') return false
  const withoutQuery = text.split(/[?#]/, 1)[0].replace(/\/+$/, '')
  return !/\/v1$/i.test(withoutQuery)
}

/** Sentinel for the legacy top-level server (non-removable, preserves old sessions). */
const DEFAULT_PROFILE_KEY = '__default__'

/** Generate a stable routing id for a newly added profile without colliding with existing keys. */
function freshProfileId(profiles) {
  let id
  do {
    id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  } while (id === DEFAULT_PROFILE_KEY || Object.hasOwn(profiles ?? {}, id))
  return id
}

/** The section entry: locale follows the host observable; data rides the inject face. */
function QwenLocalSectionEntry({ useLocale, load, save, remove }) {
  const locale = useLocale((snapshot) => (snapshot.active === 'zh' ? 'zh' : 'en'))
  const t = COPY[locale]
  const [state, setState] = React.useState({
    status: 'loading', error: null, guardError: null, view: null, draft: null,
    agentPresets: null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null,
  })
  // Password-style display for the API key: masked by default, the eye button
  // toggles between revealing and concealing the stored value.
  const [revealedKey, setRevealedKey] = React.useState(false)
  const reviewControlsRef = React.useRef(null)

  const setDraft = (patch) => setState((s) => ({ ...s, draft: s.draft === null ? null : { ...s.draft, ...patch }, guardError: null, notice: null }))

  // The named copy of one guard violation: line, field and numbers, matching
  // the server message's information content (it always named its culprit).
  const violationCopy = (lineName, v) => t.budgetCapLine
    .replaceAll('{line}', lineName)
    .replaceAll('{term}', v.term)
    .replaceAll('{budget}', v.budget.toLocaleString('en-US'))
    .replaceAll('{cap}', v.cap.toLocaleString('en-US'))
    .replaceAll('{room}', v.room.toLocaleString('en-US'))

  React.useEffect(() => {
    let alive = true
    load().then((result) => {
      if (!alive) return
      if (result.ok) setState({ status: 'ready', error: null, guardError: null, view: result.value, draft: null, agentPresets: result.agentPresets ?? null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null })
      else setState({ status: 'error', error: result.ok === false && result.error === 'ns-missing' ? t.notFound : result.error, view: null, draft: null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null })
    }).catch((error) => {
      if (!alive) return
      setState({ status: 'error', error: t.remoteError + (error instanceof Error ? error.message : String(error)), view: null, draft: null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null })
    })
    return () => { alive = false }
    // The page mounts once; reloads happen through explicit actions.
  }, [])

  const openProfile = (id) => {
    const value = state.view?.value ?? {}
    const profiles = value.profiles !== null && typeof value.profiles === 'object' ? value.profiles : {}
    if (id !== DEFAULT_PROFILE_KEY && !Object.hasOwn(profiles, id)) return
    const draft = id === DEFAULT_PROFILE_KEY ? toDraft(value) : toDraft(profiles[id])
    setRevealedKey(false)
    setState((s) => ({ ...s, page: 'edit', editingId: id, draft, error: null, guardError: null, notice: null, confirmDelete: null }))
  }

  const openNewProfile = () => {
    const profiles = state.view?.value?.profiles ?? {}
    setRevealedKey(false)
    setState((s) => ({
      ...s, page: 'edit', editingId: freshProfileId(profiles), draft: newProfileDraft(),
      error: null, guardError: null, notice: null, confirmDelete: null,
    }))
  }

  const backToList = () => {
    setRevealedKey(false)
    setState((s) => ({ ...s, page: 'list', editingId: null, draft: null, error: null, guardError: null, notice: null, confirmDelete: null }))
  }

  const requestDelete = (id) => setState((s) => ({ ...s, confirmDelete: id, notice: null, error: null }))
  const cancelDelete = () => setState((s) => ({ ...s, confirmDelete: null }))

  const confirmDeleteNow = async () => {
    const { view, confirmDelete } = state
    if (confirmDelete === null || view === null) return
    setState((s) => ({ ...s, busy: true, error: null, notice: null }))
    const result = await remove(view, confirmDelete)
    if (result.ok) {
      setState((s) => ({
        ...s, busy: false, view: result.value, page: 'list', editingId: null, draft: null,
        notice: 'deleted', confirmDelete: null, error: null, guardError: null,
      }))
    } else if (result.code === 'settings-conflict') {
      const fresh = await load()
      if (fresh.ok) setState({ status: 'ready', error: t.conflict, guardError: null, view: fresh.value, draft: null, agentPresets: fresh.agentPresets ?? null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null })
      else setState((s) => ({ ...s, busy: false, error: t.remoteError + fresh.error, confirmDelete: null }))
    } else {
      setState((s) => ({ ...s, busy: false, error: t.remoteError + result.error, confirmDelete: null }))
    }
  }

  const doSave = async () => {
    const { view, draft, editingId } = state
    if (draft.baseURL.trim() === '' || draft.model.trim() === '') {
      setState((s) => ({ ...s, error: null, guardError: t.invalidIdentity }))
      return
    }
    const numberError = draftNumberError(draft)
    if (numberError !== null) {
      setState((s) => ({ ...s, error: null, guardError: t[numberError] }))
      return
    }
    const budgetsActive = draft.effortControl !== false && draft.budgetField !== 'none'
    const windowForSave = Number.parseInt(draft.contextWindow, 10)
    const outputForSave = Number.parseInt(draft.maxTokens, 10)
    const geometryOk = windowForSave > 0 && outputForSave > 0 && windowForSave > outputForSave
    const autoGeometry = geometryOk ? autoCompactTriggerTokens(windowForSave, outputForSave) : null
    // Hard geometry only: a trigger must be positive and at or below the
    // window's safe ceiling (window - output cap - guard). An early but
    // executable trigger is a non-blocking yellow note, never a refusal.
    if (!geometryOk || autoGeometry.safeMaxTokens <= 0) {
      setState((s) => ({ ...s, error: null, guardError: t.triggerNoRoom }))
      return
    }
    if (draft.triggerAuto !== true) {
      const triggerText = String(draft.triggerTokens ?? '')
      if (!/^\d+$/.test(triggerText) || Number.parseInt(triggerText, 10) <= 0) {
        setState((s) => ({ ...s, error: null, guardError: t.invalidTriggerTokens }))
        return
      }
      const manualTrigger = Number.parseInt(triggerText, 10)
      if (manualTrigger > autoGeometry.safeMaxTokens) {
        setState((s) => ({ ...s, error: null, guardError: t.triggerTooHigh.replace('{max}', autoGeometry.safeMaxTokens.toLocaleString('en-US')) }))
        return
      }
    }
    // Answer-room guard (mirrors the server's `validateSection`, same scope):
    // it judges the NEXT STATE - the values this save would write. When the
    // budget cap is off, no thinking budget rides the request, so only the
    // 8192 answer reserve applies.
    const guard = budgetsActive ? findBudgetCapViolation(draft.maxTokens, budgetPairsOf(draft)) : null
    if (guard !== null) {
      setState((s) => ({ ...s, error: null, guardError: violationCopy(draft.dialect, guard) }))
      return
    }
    setState((s) => ({ ...s, busy: true, error: null, guardError: null }))
    // The legacy default writes the top-level form (and clears its old `line`
    // selector); a custom profile writes its full record under the stable id.
    const patch = editingId === DEFAULT_PROFILE_KEY
      ? toSavePatch(draft)
      : { profiles: { [editingId]: toProfileRecord(draft) } }
    const result = await save(view, patch)
    if (result.ok) {
      setRevealedKey(false)
      setState((s) => ({
        ...s, busy: false, view: result.value, draft: null, page: 'list', editingId: null,
        notice: 'saved', confirmDelete: null, error: null, guardError: null,
      }))
    } else if (result.code === 'settings-conflict') {
      const fresh = await load()
      if (fresh.ok) setState({ status: 'ready', error: t.conflict, guardError: null, view: fresh.value, draft: null, agentPresets: fresh.agentPresets ?? null, page: 'list', editingId: null, busy: false, notice: null, confirmDelete: null })
      else setState((s) => ({ ...s, busy: false, error: t.remoteError + fresh.error }))
    } else {
      setState((s) => ({ ...s, busy: false, error: t.remoteError + result.error }))
    }
  }

  if (state.status === 'loading') {
    return React.createElement('div', { className: 'qol' }, t.loading)
  }
  if (state.status === 'error') {
    return React.createElement('div', { className: 'qol' }, state.error)
  }
  const { view } = state
  const presetStatus = React.createElement('div', { className: 'qol-statusRow', role: 'status' },
    React.createElement(StateDot, { state: localPresetStatusState(state.agentPresets), className: 'qol-statusDot' }),
    React.createElement('span', null, localPresetStatusCopy(state.agentPresets, t)),
  )
  if (state.page === 'list' || state.draft === null) {
    const value = view.value ?? {}
    const profiles = value.profiles !== null && typeof value.profiles === 'object' && !Array.isArray(value.profiles)
      ? value.profiles
      : {}
    const cards = [{
      id: DEFAULT_PROFILE_KEY, isDefault: true,
      title: value.displayName || value.model || t.defaultProfile,
      baseURL: typeof value.baseURL === 'string' ? value.baseURL : '',
    }, ...Object.entries(profiles).map(([id, profile]) => ({
      id, isDefault: false,
      title: profile.displayName || profile.model || id,
      baseURL: typeof profile.baseURL === 'string' ? profile.baseURL : '',
    }))]
    const notice = state.notice === 'saved' ? t.profileSaved : state.notice === 'deleted' ? t.profileDeleted : null
    return React.createElement('div', { className: 'qol' },
      React.createElement('div', { className: 'qol-headGroup' },
        React.createElement('h2', { className: 'qol-title' }, t.title),
        React.createElement('p', { className: 'qol-intro' }, t.intro),
      ),
      presetStatus,
      notice === null ? null : React.createElement('p', { className: 'qol-notice', role: 'status' }, notice),
      React.createElement('div', { className: 'qol-profileList' },
        cards.map((card) => React.createElement('div', { key: card.id, className: 'qol-profileCard' },
          React.createElement('div', { className: 'qol-profileRow' },
            React.createElement('div', { className: 'qol-profileInfo' },
              React.createElement('div', { className: 'qol-profileHead' },
                React.createElement('span', { className: 'qol-profileName' }, card.title),
                card.isDefault ? React.createElement('span', { className: 'qol-profileTag' }, t.defaultProfile) : null,
              ),
              React.createElement('div', { className: 'qol-profileMeta' }, card.baseURL || '—'),
            ),
            React.createElement('div', { className: 'qol-profileActions' },
              React.createElement('button', {
                type: 'button', className: 'qol-rowButton qol-rowSecondary',
                onClick: () => { openProfile(card.id) },
              }, t.edit),
              card.isDefault ? null : React.createElement('button', {
                type: 'button', className: 'qol-rowButton qol-rowDanger',
                onClick: () => { requestDelete(card.id) },
              }, t.remove),
            ),
          ),
          state.confirmDelete === card.id ? React.createElement('div', { className: 'qol-confirmRow', role: 'group' },
            React.createElement('span', { className: 'qol-confirmText' }, t.deleteConfirm),
            React.createElement('span', { className: 'qol-confirmActions' },
              React.createElement('button', {
                type: 'button', className: 'qol-rowButton qol-rowSecondary',
                onClick: cancelDelete,
              }, t.cancel),
              React.createElement('button', {
                type: 'button', className: 'qol-rowButton qol-rowDanger', disabled: state.busy,
                onClick: () => { void confirmDeleteNow() },
              }, t.deleteConfirmYes),
            ),
          ) : null,
        )),
      ),
      state.error === null ? null : React.createElement('p', { className: 'qol-error', role: 'alert' }, state.error),
      React.createElement('div', { className: 'qol-addRow' },
        React.createElement('button', {
          type: 'button', className: 'qol-addButton', onClick: openNewProfile,
        }, `+ ${t.addProfile}`),
      ),
    )
  }
  const { draft } = state
  // Trigger geometry: an independent absolute token count. Auto derives it
  // from this profile's window and output cap; manual is an exact override in
  // the same field. Editing any other field never rewrites the trigger. An
  // early but executable value only raises a yellow note; hard geometry errors
  // refuse the save.
  const windowTokens = /^\d+$/.test(draft.contextWindow) ? Number.parseInt(draft.contextWindow, 10) : 0
  const outputTokens = /^\d+$/.test(draft.maxTokens) ? Number.parseInt(draft.maxTokens, 10) : 0
  const budgetsActive = draft.effortControl !== false && draft.budgetField !== 'none'
  const geometryOk = windowTokens > 0 && outputTokens > 0 && windowTokens > outputTokens
  const autoGeometry = geometryOk ? autoCompactTriggerTokens(windowTokens, outputTokens) : null
  const safeMax = autoGeometry !== null ? autoGeometry.safeMaxTokens : -1
  const autoTokens = autoGeometry !== null && autoGeometry.triggerTokens > 0 ? autoGeometry.triggerTokens : null
  const manualDraftTokens = /^\d+$/.test(String(draft.triggerTokens ?? '')) ? Number.parseInt(draft.triggerTokens, 10) : NaN
  const manualTokens = Number.isInteger(manualDraftTokens) ? manualDraftTokens : null
  const effectiveTokens = draft.triggerAuto ? autoTokens : manualTokens
  const effectivePctText = triggerPercentText(effectiveTokens, windowTokens)
  const earlyTrigger = triggerIsEarly(effectiveTokens, windowTokens)
  const sliderValue = draft.triggerAuto
    ? 1
    : Math.min(Math.max(1, manualTokens ?? 1), Math.max(1, safeMax))
  // Status mirrors the slider thumb; when geometry shrank under a stale manual
  // value, show the clamped reachable value and leave the red check below.
  const statusTokens = draft.triggerAuto ? autoTokens : (safeMax >= 1 ? sliderValue : manualTokens)
  const toggleManualTrigger = (manualOn) => {
    if (!manualOn) {
      setDraft({ triggerAuto: true })
      return
    }
    // Manual starts from the current auto recommendation so toggling it on
    // after a window/cap edit cannot resurrect a stale hidden token value.
    setDraft({ triggerAuto: false, triggerTokens: autoTokens !== null ? String(autoTokens) : '' })
  }
  // Custom mapping switch: any non-empty exposed-tier entry is manual mode;
  // off writes blanks so the adapter falls back to automatic discovery.
  const customMappingOn = ['low', 'medium', 'high', 'max']
    .some((tier) => String(draft.effortMap?.[tier] ?? '').trim() !== '')
  const toggleReviewControls = (next) => {
    setDraft(reviewTogglePatch(draft, next))
    if (!next) return
    const scroll = () => {
      const block = reviewControlsRef.current
      if (block !== null) block.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    }
    // Wait two frames for the newly revealed fields to lay out, then keep the
    // whole switch + fields visible above the sticky Save/Cancel footer.
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(scroll))
    else setTimeout(scroll, 0)
  }
  const toggleCustomMapping = (on) => {
    if (!on) {
      setDraft({ effortMap: { low: '', medium: '', high: '', max: '', xhigh: '' } })
      return
    }
    const current = effortMapOf(draft.effortMap)
    if (['low', 'medium', 'high', 'max'].some((tier) => current[tier] !== '')) {
      setDraft({ effortMap: { low: current.low, medium: current.medium, high: current.high, max: current.max, xhigh: '' } })
      return
    }
    const suggestion = suggestedEffortMap(draft.model)
    const seeded = {}
    for (const tier of ['low', 'medium', 'high', 'max']) {
      seeded[tier] = suggestion[tier] !== tier ? suggestion[tier] : ''
    }
    setDraft({ effortMap: { ...seeded, xhigh: '' } })
  }
  return React.createElement('div', { className: 'qol' },
    React.createElement('div', { className: 'qol-headGroup' },
      React.createElement('h2', { className: 'qol-title' }, t.title),
      React.createElement('p', { className: 'qol-intro' }, t.intro),
    ),
    presetStatus,
    React.createElement('div', { className: 'qol-editor' },
      React.createElement(Field, { label: t.baseURL, help: t.baseURLHint },
        React.createElement(Input, { className: 'qol-input', value: draft.baseURL, onChange: (e) => { setDraft({ baseURL: e.target.value }) } }),
      ),
      baseURLMissingV1(draft.baseURL)
        ? React.createElement('p', { className: 'qol-warning', role: 'note' }, t.baseURLV1Warning)
        : null,
      React.createElement(Field, { label: t.model, help: t.modelHint },
        React.createElement(Input, { className: 'qol-input', value: draft.model, onChange: (e) => { setDraft({ model: e.target.value }) } }),
      ),
      // Official provider-editor pattern: extra provider fields live in a
      // folded Advanced settings section under the card's primary fields.
      React.createElement('details', { className: 'qol-fold' },
        React.createElement('summary', { className: 'qol-foldHead' },
          React.createElement('span', { className: 'qol-foldTitle' }, t.advanced),
          React.createElement('span', { className: 'qol-chevron', 'aria-hidden': true }, '\u25B8'),
        ),
        React.createElement('div', { className: 'qol-foldBody' },
          React.createElement(Field, { label: t.apiKey, help: t.apiKeyHint },
            // The eye toggle overlays the right edge of the key input
            // (close-aligned to the slot) and swaps between the open and
            // closed icons on click.
            React.createElement('div', { style: { position: 'relative' } },
              React.createElement(Input, {
                className: 'qol-input',
                type: revealedKey ? 'text' : 'password',
                placeholder: t.apiKeyOptional,
                value: draft.apiKey,
                onChange: (e) => { setDraft({ apiKey: e.target.value }) },
                style: { paddingRight: 34 },
              }),
              React.createElement('button', {
                type: 'button',
                title: revealedKey ? t.concealKey : t.revealKey,
                onClick: () => { setRevealedKey((v) => !v) },
                style: {
                  position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dsw-alias-label-tertiary)', padding: 4,
                  display: 'flex', alignItems: 'center',
                },
              }, revealedKey ? EYE_OPEN : EYE_CLOSED)),
          ),
          React.createElement('div', { className: 'qol-row2' },
            React.createElement(Field, { label: t.contextWindow },
              React.createElement(Input, { className: 'qol-input', inputMode: 'numeric', value: draft.contextWindow, onChange: digitsOnly((v) => { setDraft({ contextWindow: v }) }) })),
            React.createElement(Field, { label: t.maxTokens },
              React.createElement(Input, { className: 'qol-input', inputMode: 'numeric', value: draft.maxTokens, onChange: digitsOnly((v) => { setDraft({ maxTokens: v }) }) })),
          ),
          // Thinking budget cap: sits below the window caps and above the
          // inline budgets it gates. ON sends the per-tier reasoning budget;
          // OFF omits only that cap while the selected effort name and thinking
          // remain active.
          React.createElement('div', { className: 'qol-field' },
            React.createElement('div', { className: 'qol-switchHead' },
              React.createElement('span', { className: 'qol-switchHeadLeft' },
                React.createElement('span', { className: 'qol-switchLabel' }, t.effortControl),
                React.createElement(Help, { text: t.effortControlHint }),
              ),
              React.createElement(Switch, {
                checked: draft.effortControl,
                onChange: (next) => { setDraft({ effortControl: next }) },
                label: t.effortControl,
              }),
            ),
            draft.effortControl ? null : React.createElement('p', { className: 'qol-hint' }, t.effortControlOff),
          ),
          // Budget section: inline directly under the budget-cap switch (no
          // secondary fold). It hides when the cap is off, but the effort name
          // and manual mapping below stay active. Four exposed thinking tiers
          // only; the old xhigh slot is a hidden alias mirroring max. Defaults
          // follow 2048/4096/8192/16384 with the output cap raised to leave
          // the 8192 answer reserve under the top tier.
          budgetsActive ? React.createElement('div', { className: 'qol-subsection' },
            React.createElement('div', { className: 'qol-subsectionTitle' }, t.thinking),
            React.createElement('div', { className: 'qol-row4' },
              ['low', 'medium', 'high', 'max'].map((effort) =>
                React.createElement(Field, { key: effort, label: effort },
                  React.createElement(Input, { className: 'qol-input', inputMode: 'numeric', value: draft[effort], onChange: digitsOnly((v) => { setDraft({ [effort]: v }) }) }),
                ),
              ),
            ),
          ) : null,
          // Manual effort mapping: inline after the budgets and always active,
          // even when the budget cap is off (the effort name is still sent).
          React.createElement('div', { className: 'qol-subsection' },
            React.createElement('div', { className: 'qol-subsectionTitle' }, t.customMap),
            React.createElement('div', { className: 'qol-field' },
              React.createElement('div', { className: 'qol-switchHead' },
                React.createElement('span', { className: 'qol-switchHeadLeft' },
                  React.createElement('span', { className: 'qol-switchLabel' }, t.customMapEnable),
                  React.createElement(Help, { text: t.customMapHint }),
                ),
                React.createElement(Switch, {
                  checked: customMappingOn,
                  onChange: (next) => { toggleCustomMapping(next) },
                  label: t.customMapEnable,
                }),
              ),
              customMappingOn
                ? React.createElement('div', { className: 'qol-row4 qol-mapGrid' },
                  ['low', 'medium', 'high', 'max'].map((tier) =>
                    React.createElement(Field, { key: tier, label: tier },
                      React.createElement(Input, {
                        className: 'qol-input qol-mapInput',
                        'aria-label': `${t.mapLevel} ${tier} ${t.mapSendAs}`,
                        value: draft.effortMap?.[tier] ?? '',
                        placeholder: tier,
                        onChange: (e) => { setDraft({ effortMap: { ...(draft.effortMap ?? {}), [tier]: e.target.value } }) },
                      }),
                    ),
                  ),
                )
                : React.createElement('p', { className: 'qol-hint qol-mapAuto' }, t.customMapAuto),
            ),
          ),
          // Independent compaction trigger: absolute token count. Auto derives
          // it from this profile's own window/output geometry; manual is an
          // exact override in one field. Early (<50%) is a non-blocking yellow
          // note; only impossible geometry or an out-of-range manual value is
          // refused at save.
          React.createElement('div', { className: 'qol-field' },
            React.createElement('div', { className: 'qol-switchHead' },
              React.createElement('span', { className: 'qol-switchHeadLeft' },
                React.createElement('span', { className: 'qol-switchLabel' }, t.compactTrigger),
                React.createElement(Help, { text: t.compactTriggerHint }),
              ),
              React.createElement(Switch, {
                checked: draft.triggerAuto !== true,
                onChange: toggleManualTrigger,
                label: t.compactTriggerManual,
              }),
            ),
            draft.triggerAuto
              ? React.createElement('div', { className: 'qol-triggerAuto' },
                autoTokens === null
                  ? React.createElement('p', { className: 'qol-error', role: 'alert' }, t.triggerNoRoom)
                  : React.createElement('div', { className: 'qol-triggerStatusRow' },
                    React.createElement('span', { className: 'qol-triggerStatusText' },
                      compactTokenStatus(autoTokens, windowTokens)),
                  ),
                earlyTrigger
                  ? React.createElement('p', { className: 'qol-warning', role: 'note' },
                    t.compactTriggerEarly.replace('{pct}', effectivePctText))
                  : null,
              )
              : React.createElement('div', { className: 'qol-triggerManual' },
                safeMax >= 1
                  ? React.createElement('div', { className: 'qol-triggerStatusRow' },
                    React.createElement('span', { className: 'qol-triggerStatusText' },
                      compactTokenStatus(statusTokens, windowTokens)),
                    React.createElement('span', { className: 'qol-triggerMaxNote' },
                      t.compactTriggerMax.replace('{max}', safeMax.toLocaleString('en-US'))),
                  )
                  : React.createElement('p', { className: 'qol-error', role: 'alert' }, t.triggerNoRoom),
                safeMax >= 1
                  ? React.createElement('input', {
                    className: 'qol-slider',
                    type: 'range',
                    min: 1,
                    max: safeMax,
                    step: 1,
                    value: sliderValue,
                    'aria-label': t.compactTriggerManual,
                    onChange: (e) => { setDraft({ triggerTokens: e.target.value }) },
                  })
                  : null,
                manualTokens !== null && safeMax >= 1 && manualTokens > safeMax
                  ? React.createElement('p', { className: 'qol-error', role: 'alert' },
                    t.triggerTooHigh.replace('{max}', safeMax.toLocaleString('en-US')))
                  : null,
                earlyTrigger
                  ? React.createElement('p', { className: 'qol-warning', role: 'note' },
                    t.compactTriggerEarly.replace('{pct}', effectivePctText))
                  : null,
              ),
          ),
          React.createElement('div', { className: 'qol-field' },
            React.createElement('div', { className: 'qol-switchHead' },
              React.createElement('span', { className: 'qol-switchHeadLeft' },
                React.createElement('span', { className: 'qol-switchLabel' }, t.summarizeImages),
                React.createElement(Help, { text: t.summarizeHint }),
              ),
              React.createElement(Switch, {
                checked: draft.images === 'keep',
                onChange: (next) => { setDraft({ images: next ? 'keep' : 'strip' }) },
                label: t.summarizeImages,
              }),
            ),
          ),
          React.createElement('div', { className: 'qol-row2' },
            React.createElement(Field, { label: t.keepTurns, help: t.keepTurnsHint },
              React.createElement(Input, { className: 'qol-input', inputMode: 'numeric', value: draft.keepTurns, onChange: digitsOnly((v) => { setDraft({ keepTurns: v }) }) })),
            React.createElement(Field, { label: t.toolChars },
              React.createElement(Input, { className: 'qol-input', inputMode: 'numeric', value: draft.toolChars, onChange: digitsOnly((v) => { setDraft({ toolChars: v }) }) })),
          ),
          React.createElement('div', {
            ref: reviewControlsRef,
            className: 'qol-field qol-reviewField',
            'data-qol-review': true,
            'data-qol-review-active': draft.reviewEnabled === true,
          },
            React.createElement('div', { className: 'qol-switchHead' },
              React.createElement('span', { className: 'qol-switchHeadLeft' },
                React.createElement('span', { className: 'qol-switchLabel' }, t.experimentalReview),
                React.createElement(Help, { text: t.reviewEnableHint }),
              ),
              React.createElement(Switch, {
                checked: draft.reviewEnabled === true,
                onChange: (next) => { toggleReviewControls(next) },
                label: t.experimentalReview,
              }),
            ),
            draft.reviewEnabled === true
              ? React.createElement('div', { className: 'qol-reviewBody', 'data-qol-review-controls': true },
              React.createElement('div', { className: 'qol-row2' },
                React.createElement(Field, { label: t.reviewMaxTokens, help: t.reviewMaxTokensHint },
                  React.createElement(Input, {
                    className: 'qol-input',
                    inputMode: 'numeric',
                    value: draft.reviewMaxTokens ?? '',
                    onChange: digitsOnly((v) => { setDraft({ reviewMaxTokens: v }) }),
                  }),
                ),
                React.createElement(Field, { label: t.reviewEffort, help: t.reviewEffortHint },
                  React.createElement('div', { className: 'qol-selectWrap' },
                    React.createElement('select', {
                      className: 'qol-select',
                      'aria-label': t.reviewEffort,
                      'data-qol-review-effort': draft.reviewEffort ?? 'inherit',
                      value: draft.reviewEffort ?? 'inherit',
                      onChange: (e) => { setDraft({ reviewEffort: e.target.value }) },
                    }, REVIEW_EFFORTS.map((effort, index) => React.createElement('option', { key: effort, value: effort }, t.reviewEffortOptions[index]))),
                    React.createElement('span', { className: 'qol-selectChevron', 'aria-hidden': true }, '\u25BE'),
                  ),
                ),
              ),
            )
              : null,
          ),
        ),
      ),
      // Save errors stay inside the editing surface above the action row. Guard
      // refusals clear on any input change; remote/conflict errors ride until
      // the next save.
      state.error !== null || state.guardError !== null
        ? React.createElement('p', { className: 'qol-error', role: 'alert' }, state.error ?? state.guardError)
        : null,
      React.createElement('div', { className: 'qol-footer' },
        React.createElement(Button, { variant: 'outline', disabled: state.busy, onClick: backToList }, t.cancel),
        React.createElement(Button, { variant: 'primary', disabled: state.busy, onClick: () => { void doSave() } }, state.busy ? t.saving : t.save),
      ),
    ),
  )
}
/**
 * Register the settings page.
 * @param ctx - the client root context (slots and the settings Remote).
 */
export function apply(ctx) {
  const locale = () => (ctx.locale.getSnapshot().active === 'zh' ? 'zh' : 'en')
  ctx.slots.inject('settings.section', () => ctx.slots.register(
    {
      name: 'settings.section',
      id: 'local-qol',
      order: 90,
      label: () => (locale() === 'en' ? 'Local LLM' : '本地模型'),
      inject: () => ({
        hooks: { locale: ctx.locale },
        load: async () => {
          const response = await ctx.remote.settings.describe()
          if (response.ok !== true) return { ok: false, error: response.error.message }
          const view = response.value.namespaces.find((entry) => entry.ns === NS)
          if (view === undefined) return { ok: false, error: 'ns-missing' }
          // The preset roster service is optional here, so read it with the
          // strict `ctx.get` (the scoped ctx proxy hides undeclared services).
          // The row marked isDefault is the same fact the Agent presets page
          // shows; an absent service or refusal leaves the status neutral.
          let agentPresets = null
          try {
            const rosterService = typeof ctx.get === 'function'
              ? (ctx.get('remote.agentPresets') ?? ctx.get('remote.agent-presets'))
              : undefined
            if (rosterService !== undefined) {
              const roster = await rosterService.list()
              if (roster?.ok === true && Array.isArray(roster.value?.presets)) {
                const presets = roster.value.presets
                const localRow = presets.find((row) => row?.id === PRESET_ID)
                const defaultRow = presets.find((row) => row?.isDefault === true)
                agentPresets = {
                  hasLocalPreset: localRow !== undefined,
                  localIsDefault: localRow?.isDefault === true,
                  defaultPreset: defaultRow?.id ?? null,
                }
              }
            }
          } catch { /* roster read failed; keep the status neutral */ }
          return { ok: true, value: view, agentPresets }
        },
        save: async (view, patch) => {
          const response = await ctx.remote.settings.update(NS, patch, view.revision)
          if (response.ok !== true) return { ok: false, code: response.error.code, error: response.error.message }
          // Keep the official session-layer default model in step with the
          // model field: when the `agent-default-model` row already points at
          // this provider, repoint its model id at the edited value (another
          // provider's pick is never touched). Best-effort; the composer
          // picker stays the manual path.
          try {
            const fresh = await ctx.remote.settings.describe()
            const row = fresh.ok === true
              ? fresh.value.namespaces.find((entry) => entry.ns === 'agent-default-model')
              : undefined
            // A custom-profile save carries no top-level model field and must
            // not overwrite the session default with undefined.
            if (typeof patch.model === 'string' && row !== undefined && row.value?.provider === NS && row.value.model !== patch.model) {
              await ctx.remote.settings.update('agent-default-model', { model: patch.model }, row.revision)
            }
          } catch { /* the row is absent or read-only - leave it alone */ }
          return { ok: true, value: response.value }
        },
        remove: async (view, id) => {
          const response = await ctx.remote.settings.mutate(NS, [{ op: 'unset', path: ['profiles', id] }], view.revision)
          if (response.ok !== true) return { ok: false, code: response.error.code, error: response.error.message }
          return { ok: true, value: response.value }
        },
      }),
    },
    QwenLocalSectionEntry,
  ))
}

/**
 * Whether this draft enables at least one experimental reviewer override.
 * Defaults (blank cap / inherit effort) keep the disclosure in its Off state.
 * @param draft - reviewer draft fields.
 * @returns true when a positive output cap or non-inherit effort is selected.
 */
export function reviewControlsActive(draft) {
  const cap = String(draft?.reviewMaxTokens ?? '').trim()
  const capOn = /^\d+$/.test(cap) && Number.parseInt(cap, 10) > 0
  const effort = draft?.reviewEffort ?? 'inherit'
  return capOn || effort !== 'inherit'
}

/**
 * Build the Switch transition for experimental reviewer controls. Turning the
 * switch off clears both overrides so the saved config returns to v0.4.5's
 * defaults. Turning it on preserves an existing positive cap and otherwise
 * seeds the 4096 starting cap; the effort choice stays unchanged.
 * @param draft - current reviewer draft fields.
 * @param enabled - desired switch state.
 * @returns the reviewer draft patch to apply.
 */
export function reviewTogglePatch(draft, enabled) {
  if (!enabled) {
    return { reviewEnabled: false, reviewMaxTokens: '', reviewEffort: 'inherit' }
  }
  const cap = String(draft?.reviewMaxTokens ?? '').trim()
  const hasCap = /^\d+$/.test(cap) && Number.parseInt(cap, 10) > 0
  return hasCap
    ? { reviewEnabled: true }
    : { reviewEnabled: true, reviewMaxTokens: '4096' }
}

/**
 * The save gate's number validation (exported for tests): the geometry and
 * thinking-budget fields must be strictly positive, while the two trim knobs
 * accept zero as their documented off mode (keepTurns 0 strips all reasoning,
 * toolChars 0 lifts the tool-result cap; the backend implements both, so the
 * tab must not outvote them - issue #4).
 * @param draft - the tab draft.
 * @returns the error dictionary key ("invalidNumber", "invalidTrim",
 * "invalidReviewMax" or "invalidReviewSetup"), or null when the draft passes.
 */
export function draftNumberError(draft) {
  const positive = [
    draft.contextWindow, draft.maxTokens, draft.low, draft.medium, draft.high, draft.xhigh, draft.max, draft.defaultBudget,
  ]
  if (positive.some((text) => /^\d+$/.test(String(text)) === false || Number.parseInt(text, 10) <= 0)) return 'invalidNumber'
  const trims = [draft.keepTurns, draft.toolChars]
  if (trims.some((text) => /^\d+$/.test(String(text)) === false)) return 'invalidTrim'
  const reviewCap = String(draft.reviewMaxTokens ?? '').trim()
  if (reviewCap !== '') {
    const parsed = /^\d+$/.test(reviewCap) ? Number.parseInt(reviewCap, 10) : NaN
    if (!Number.isSafeInteger(parsed) || parsed < 0) return 'invalidReviewMax'
  }
  if (draft.reviewEnabled === true && !reviewControlsActive(draft)) return 'invalidReviewSetup'
  return null
}

/** Plugin name, mirroring the host half. */
export const name = 'local-qol'

/** Hard client dependencies. `remote` and the dotted `remote.settings` are Cordis client services; the gateway provides each Remote namespace under its dotted name, and the ctx proxy resolves `ctx.remote.settings` against that one. */
export const inject = ['slots', 'locale', 'remote', 'remote.settings']
