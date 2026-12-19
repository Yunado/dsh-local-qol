/**
 * Configuration resolution: defaults, environment fallbacks, and validation.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createVolatile, updateVolatile } from '@deepseek-ai/cosmokit'
import { resolveConfig, DEFAULT_BASE_URL, DEFAULT_LLAMA_BASE_URL, DEFAULT_TABBYAPI_BASE_URL, DEFAULT_TABBYAPI_MODEL, DEFAULT_TABBYAPI_CONTEXT_WINDOW, DEFAULT_TABBYAPI_MAX_TOKENS, DEFAULT_OMLX_BASE_URL, DEFAULT_OMLX_MODEL, DEFAULT_OMLX_CONTEXT_WINDOW, DEFAULT_OMLX_MAX_TOKENS, DEFAULT_CONTEXT_WINDOW, DEFAULT_MAX_TOKENS, DEFAULT_MODEL, DEFAULT_LLAMA_MODEL, DEFAULT_THINKING_BUDGETS, REVIEW_EFFORTS } from '../src/config.js'

test('resolveConfig: built-in defaults open on the general default (llama.cpp line)', () => {
  const resolved = resolveConfig({}, {})
  // The base-url default follows the dialect: each line owns its slot in the
  // fresh-install port ladder 8080 / 8081 / 8082 / 8083 (llama.cpp, NInfer,
  // TabbyAPI, oMLX), so no two lines collide on one port out of the box.
  assert.equal(resolved.baseURL, DEFAULT_LLAMA_BASE_URL)
  assert.equal(resolveConfig({ dialect: 'ninfer' }, {}).baseURL, DEFAULT_BASE_URL)
  // The model default follows the dialect: both lines currently share the
  // neutral line name (no quant suffix).
  assert.equal(resolved.model, DEFAULT_LLAMA_MODEL)
  assert.equal(resolveConfig({ dialect: 'ninfer' }, {}).model, DEFAULT_MODEL)
  assert.equal(resolved.apiKey, undefined)
  assert.equal(resolved.dialect, 'llamacpp')
  // The geometry and budgets arrive through the shared starter constants: the
  // wiring (resolveConfig reaches the constants at all) is pinned, the numbers
  // themselves are tunable defaults, not pinned by this test.
  assert.equal(resolved.contextWindow, DEFAULT_CONTEXT_WINDOW)
  assert.equal(resolved.maxTokens, DEFAULT_MAX_TOKENS)
  assert.deepEqual(resolved.thinkingBudgets, DEFAULT_THINKING_BUDGETS)
  assert.deepEqual(resolved.provider, ['qwen38'])
})

test('resolveConfig: patch row beats environment, environment beats default', () => {
  const env = {
    DSH_QWEN38_BASE_URL: 'http://env-host:8080/v1',
    DSH_QWEN38_MODEL: 'env-model',
    DSH_QWEN38_DIALECT: 'llamacpp',
  }
  const fromEnv = resolveConfig({}, env)
  assert.equal(fromEnv.baseURL, 'http://env-host:8080/v1')
  assert.equal(fromEnv.model, 'env-model')
  assert.equal(fromEnv.dialect, 'llamacpp')
  assert.equal(fromEnv.includeUsage, true)

  const fromRow = resolveConfig({ baseURL: 'http://row-host:8082/v1' }, env)
  assert.equal(fromRow.baseURL, 'http://row-host:8082/v1')
  assert.equal(fromRow.model, 'env-model')
})

test('resolveConfig: empty strings count as unset; llamacpp default includeUsage', () => {
  const resolved = resolveConfig({ baseURL: '   ', dialect: 'llamacpp' }, {})
  assert.equal(resolved.baseURL, DEFAULT_LLAMA_BASE_URL)
  assert.equal(resolved.includeUsage, true)
})

test('resolveConfig: includeUsage is explicit-only, both dialects default on', () => {
  assert.equal(resolveConfig({ includeUsage: false }, {}).includeUsage, false)
  assert.equal(resolveConfig({ includeUsage: true, dialect: 'llamacpp' }, {}).includeUsage, true)
})

test('resolveConfig: displayName resolves row over env and stays unset without either', () => {
  const env = { DSH_QWEN38_DISPLAY_NAME: 'Env Name' }
  assert.equal(resolveConfig({}, env).displayName, 'Env Name')
  assert.equal(resolveConfig({ displayName: 'Row Name' }, env).displayName, 'Row Name')
  assert.equal(resolveConfig({}, {}).displayName, undefined)
})

test('resolveConfig: defaultEffort defaults to medium, row beats env, invalid effort fails loud', () => {
  const env = { DSH_QWEN38_DEFAULT_EFFORT: 'low' }
  assert.equal(resolveConfig({}, env).defaultEffort, 'low')
  assert.equal(resolveConfig({ defaultEffort: 'xhigh' }, env).defaultEffort, 'max')
  assert.equal(resolveConfig({ defaultEffort: 'max' }, {}).defaultEffort, 'max')
  assert.equal(resolveConfig({}, {}).defaultEffort, 'medium')
  assert.throws(() => resolveConfig({ defaultEffort: 'ultra' }, {}), /defaultEffort "ultra" is not a declared effort/)
  assert.equal(resolveConfig({ defaultEffort: 'off' }, {}).defaultEffort, 'off')
})

test('resolveConfig: invalid dialect fails loud', () => {
  assert.throws(() => resolveConfig({ dialect: 'vllm' }, {}), /dialect must be/)
})

test('resolveConfig: the tabbyapi line opens on its own line defaults', () => {
  const resolved = resolveConfig({ dialect: 'tabbyapi' }, {})
  assert.equal(resolved.dialect, 'tabbyapi')
  // Dialect-switch wiring: the tabbyapi constants are selected (values are
  // tunable defaults, referenced through the constants, never as literals).
  assert.equal(resolved.baseURL, DEFAULT_TABBYAPI_BASE_URL)
  assert.equal(resolved.model, DEFAULT_TABBYAPI_MODEL)
  assert.equal(resolved.contextWindow, DEFAULT_TABBYAPI_CONTEXT_WINDOW)
  assert.equal(resolved.maxTokens, DEFAULT_TABBYAPI_MAX_TOKENS)
})

test('resolveConfig: the omlx line opens on its own endpoint defaults, and supports OMLX_API_KEY', () => {
  const resolved = resolveConfig({ dialect: 'omlx' }, {})
  assert.equal(resolved.dialect, 'omlx')
  // Dialect-switch wiring through the omlx constants (no literal defaults).
  assert.equal(resolved.baseURL, DEFAULT_OMLX_BASE_URL)
  assert.equal(resolved.model, DEFAULT_OMLX_MODEL)
  assert.equal(resolved.contextWindow, DEFAULT_OMLX_CONTEXT_WINDOW)
  assert.equal(resolved.maxTokens, DEFAULT_OMLX_MAX_TOKENS)

  const withKey = resolveConfig({ dialect: 'omlx' }, { OMLX_API_KEY: 'sk-test-key' })
  assert.equal(withKey.apiKey, 'sk-test-key')

  const dshKeyTakesPrecedence = resolveConfig({ dialect: 'omlx' }, { DSH_QWEN38_API_KEY: 'dsh-key', OMLX_API_KEY: 'omlx-key' })
  assert.equal(dshKeyTakesPrecedence.apiKey, 'dsh-key')
})

test('resolveConfig: budget map drops malformed entries, falls back when all drop', () => {
  // The default defaultEffort (medium) must be a declared effort, so the
  // partial-budget case names one explicitly; an all-drop map keeps the
  // built-in budgets, where medium is declared.
  assert.deepEqual(resolveConfig({ thinkingBudgets: { low: 100, medium: 'x', xhigh: -3 }, defaultEffort: 'low' }, {}).thinkingBudgets, {
    low: 100,
    medium: DEFAULT_THINKING_BUDGETS.medium,
    high: DEFAULT_THINKING_BUDGETS.high,
    xhigh: DEFAULT_THINKING_BUDGETS.xhigh,
    max: DEFAULT_THINKING_BUDGETS.max,
  })
  assert.deepEqual(resolveConfig({ thinkingBudgets: { low: 'x' } }, {}).thinkingBudgets, DEFAULT_THINKING_BUDGETS)
})

test('resolveConfig: integer settings accept positive integers only, env accepts digit strings', () => {
  // An invalid value falls back to the starter constant (the constant is the
  // wiring; its number is a tunable default, not pinned).
  assert.equal(resolveConfig({ contextWindow: 0 }, {}).contextWindow, DEFAULT_CONTEXT_WINDOW)
  assert.equal(resolveConfig({ contextWindow: 123 }, {}).contextWindow, 123)
  assert.equal(resolveConfig({}, { DSH_QWEN38_CONTEXT_WINDOW: '99999' }).contextWindow, 99999)
  assert.equal(resolveConfig({}, { DSH_QWEN38_CONTEXT_WINDOW: 'abc' }).contextWindow, DEFAULT_CONTEXT_WINDOW)
})

test('resolveConfig: provider list trims and filters empties, falls back when empty', () => {
  assert.deepEqual(resolveConfig({ provider: [' a ', '', 'b'] }, {}).provider, ['a', 'b'])
  assert.deepEqual(resolveConfig({ provider: [] }, {}).provider, ['qwen38'])
})

test('resolveConfig: the line selector activates the named lines block wholesale', () => {
  const base = {
    line: 'tabbyapi',
    baseURL: 'http://flat/v1',
    model: 'flat-model',
    lines: {
      tabbyapi: { baseURL: 'http://localhost:8083/v1', model: 'Flash-Next-EXL3', contextWindow: 131072, maxTokens: 32768, apiKey: 'k9' },
      ninfer: { baseURL: 'http://localhost:8082/v1', model: 'ninfer-line' },
    },
  }
  const resolved = resolveConfig(base, {})
  assert.equal(resolved.dialect, 'tabbyapi')
  assert.equal(resolved.baseURL, 'http://localhost:8083/v1')
  assert.equal(resolved.model, 'Flash-Next-EXL3')
  assert.equal(resolved.contextWindow, 131072)
  assert.equal(resolved.maxTokens, 32768)
})

test('resolveConfig: empty or unknown line keeps the legacy flat form authoritative', () => {
  assert.equal(resolveConfig({ line: '', baseURL: 'http://flat/v1' }, {}).baseURL, 'http://flat/v1')
  // A line naming a block the config does not carry changes nothing but the
  // dialect guard still runs (flat dialect stays the flat one).
  const resolved = resolveConfig({ line: 'omlx', dialect: 'ninfer', baseURL: 'http://flat/v1' }, {})
  assert.equal(resolved.baseURL, 'http://flat/v1')
  assert.equal(resolved.dialect, 'ninfer')
})

test('resolveConfig: volatile leaf refs (0.2.0 hosts) unwrap, nested included, and track hot commits', () => {
  // The parsed Config a 0.2.0 host hands the plugin: every .volatile() leaf
  // (flat and nested) is a live ref object, not a primitive.
  const config = {
    dialect: createVolatile('llamacpp'),
    model: createVolatile('qwen3.8-27b'),
    displayName: createVolatile(''),
    maxTokens: createVolatile(52428),
    thinkingBudgets: { low: createVolatile(1024), medium: createVolatile(8192), xhigh: createVolatile(16384) },
    lines: { ninfer: { model: createVolatile('ninfer-line'), apiKey: createVolatile('') } },
  }
  const resolved = resolveConfig(config, {})
  assert.equal(resolved.model, 'qwen3.8-27b')
  assert.equal(resolved.maxTokens, 52428)
  assert.equal(resolved.thinkingBudgets.medium, 8192)
  // A hot commit mutates the ref in place; the next read sees the new value
  // (this is the line-switch the settings tab performs).
  updateVolatile(config.model, createVolatile('Qwen3.8-Flash-Next'))
  assert.equal(resolveConfig(config, {}).model, 'Qwen3.8-Flash-Next')
  // Nested refs unwrap in the line-selector form too.
  const switched = resolveConfig({ ...config, line: createVolatile('ninfer') }, {})
  assert.equal(switched.dialect, 'ninfer')
  assert.equal(switched.model, 'ninfer-line')
})

test('resolveConfig: a per-line thinkingLevelMap wins; an empty map falls back to the top-level one', () => {
  const base = {
    line: 'llamacpp', dialect: 'llamacpp', thinkingLevelMap: { xhigh: 'high' },
    lines: { llamacpp: { thinkingLevelMap: { medium: 'high' } } },
  }
  assert.deepEqual(resolveConfig(base, {}).thinkingLevelMap, { medium: 'high' })
  const empty = {
    line: 'llamacpp', dialect: 'llamacpp', thinkingLevelMap: { xhigh: 'high' },
    lines: { llamacpp: { thinkingLevelMap: {} } },
  }
  assert.deepEqual(resolveConfig(empty, {}).thinkingLevelMap, { xhigh: 'high', max: 'high' })
})
test('resolveConfig: DSH_LOCAL_QOL_* env wins, legacy DSH_QWEN38_* env still reads', () => {
  assert.equal(resolveConfig({}, { DSH_LOCAL_QOL_MODEL: 'new-model' }).model, 'new-model')
  assert.equal(resolveConfig({}, { DSH_QWEN38_MODEL: 'legacy-model' }).model, 'legacy-model')
  assert.equal(resolveConfig({}, { DSH_LOCAL_QOL_MODEL: 'new-model', DSH_QWEN38_MODEL: 'legacy-model' }).model, 'new-model')
})
test('resolveConfig: generic field routing defaults from the dialect and overrides explicitly', () => {
  assert.equal(resolveConfig({ dialect: 'llamacpp' }, {}).effortField, 'kwargs')
  assert.equal(resolveConfig({ dialect: 'llamacpp' }, {}).budgetField, 'reasoning_budget_tokens')
  assert.equal(resolveConfig({ dialect: 'omlx' }, {}).budgetField, 'thinking_budget')
  assert.equal(resolveConfig({ dialect: 'omlx' }, {}).effortField, 'top')
  const explicit = resolveConfig({ dialect: 'llamacpp', effortField: 'top', budgetField: 'none' }, {})
  assert.equal(explicit.effortField, 'top')
  assert.equal(explicit.budgetField, 'none')
  assert.throws(() => resolveConfig({ effortField: 'bogus' }, {}), /effortField/)
  assert.throws(() => resolveConfig({ budgetField: 'bogus' }, {}), /budgetField/)
})
test('resolveConfig: legacy top-only budgets/map expand onto high/max; explicit new tiers win', () => {
  const legacy = resolveConfig({
    thinkingBudgets: { low: 1024, medium: 2048, xhigh: 8192 },
    thinkingLevelMap: { medium: 'high', xhigh: 'max' },
  }, {})
  assert.deepEqual(legacy.thinkingBudgets, { low: 1024, medium: 2048, high: 8192, xhigh: 8192, max: 8192 })
  assert.deepEqual(legacy.thinkingLevelMap, { medium: 'high', xhigh: 'max', max: 'max' })
  const explicit = resolveConfig({
    thinkingBudgets: { low: 1024, medium: 2048, high: 4096, xhigh: 6144, max: 8192 },
    thinkingLevelMap: { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' },
  }, {})
  assert.deepEqual(explicit.thinkingBudgets, { low: 1024, medium: 2048, high: 4096, xhigh: 6144, max: 8192 })
  assert.deepEqual(explicit.thinkingLevelMap, { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' })
})
test('resolveConfig: empty thinkingLevelMap entries clear manual overrides for auto discovery', () => {
  const resolved = resolveConfig({ thinkingLevelMap: { low: 'low', medium: '', high: '   ', xhigh: '', max: '' } }, {})
  assert.deepEqual(resolved.thinkingLevelMap, { low: 'low' })
})
test('resolveConfig: effortControl defaults on and survives explicit off', () => {
  assert.equal(resolveConfig({}, {}).effortControl, true)
  assert.equal(resolveConfig({ effortControl: false }, {}).effortControl, false)
})

test('resolveConfig: named profiles resolve independently while the top-level form stays the legacy default', () => {
  const resolved = resolveConfig({
    model: 'legacy-main',
    displayName: '',
    profiles: {
      'local-fast': {
        displayName: 'Fast Q', model: 'wire-fast', baseURL: 'http://fast:9000/v1', dialect: 'llamacpp',
        effortField: 'top', budgetField: 'reasoning_budget_tokens',
        contextWindow: 200000, maxTokens: 30000, compactThresholdPct: 75,
        thinkingBudgets: { low: 1024, medium: 4096, high: 8192, xhigh: 16384, max: 16384 },
        thinkingLevelMap: { medium: 'high' }, defaultEffort: 'medium', effortControl: true,
      },
      skipped: null,
    },
  }, {})
  assert.equal(resolved.model, 'legacy-main')
  assert.deepEqual(Object.keys(resolved.profiles), ['local-fast'])
  const fast = resolved.profiles['local-fast']
  assert.equal(fast.id, 'local-fast')
  assert.equal(fast.model, 'wire-fast')
  assert.equal(fast.displayName, 'Fast Q')
  assert.equal(fast.baseURL, 'http://fast:9000/v1')
  assert.equal(fast.contextWindow, 200000)
  assert.equal(fast.maxTokens, 30000)
  assert.deepEqual(fast.thinkingLevelMap, { medium: 'high' })
  assert.equal(fast.defaultEffort, 'medium')
  assert.equal(fast.effortControl, true)
  // Custom profiles do not re-enter line selection or carry other profiles.
  assert.deepEqual(fast.profiles, {})
})

test('resolveConfig: experimental reviewer controls default off/inherit and accept explicit profile values', () => {
  assert.deepEqual([...REVIEW_EFFORTS], ['inherit', 'off', 'low', 'medium', 'high', 'max'])
  const defaults = resolveConfig({}, {})
  assert.equal(defaults.reviewMaxTokens, undefined)
  assert.equal(defaults.reviewEffort, 'inherit')
  for (const effort of ['inherit', 'off', 'low', 'medium', 'high', 'max']) {
    assert.equal(resolveConfig({ reviewEffort: effort }, {}).reviewEffort, effort)
  }
  assert.equal(resolveConfig({ reviewMaxTokens: 4096 }, {}).reviewMaxTokens, 4096)
  assert.equal(resolveConfig({ reviewMaxTokens: 0 }, {}).reviewMaxTokens, undefined)
  assert.equal(resolveConfig({ reviewMaxTokens: -5 }, {}).reviewMaxTokens, undefined)
  assert.equal(resolveConfig({ reviewMaxTokens: 4.5 }, {}).reviewMaxTokens, undefined)
  assert.throws(() => resolveConfig({ reviewEffort: 'automatic' }, {}), /reviewEffort must be one of/)
})

test('resolveConfig: reviewer env variables supply defaults and profile values override them', () => {
  const env = {
    DSH_LOCAL_QOL_REVIEW_MAX_TOKENS: '4096',
    DSH_LOCAL_QOL_REVIEW_EFFORT: 'off',
    DSH_QWEN38_REVIEW_MAX_TOKENS: '8192',
    DSH_QWEN38_REVIEW_EFFORT: 'high',
  }
  const fromEnv = resolveConfig({}, env)
  assert.equal(fromEnv.reviewMaxTokens, 4096)
  assert.equal(fromEnv.reviewEffort, 'off')
  const legacyEnv = resolveConfig({}, {
    DSH_QWEN38_REVIEW_MAX_TOKENS: '2048',
    DSH_QWEN38_REVIEW_EFFORT: 'low',
  })
  assert.equal(legacyEnv.reviewMaxTokens, 2048)
  assert.equal(legacyEnv.reviewEffort, 'low')
  const rowWins = resolveConfig({ reviewMaxTokens: 8192, reviewEffort: 'max' }, env)
  assert.equal(rowWins.reviewMaxTokens, 8192)
  assert.equal(rowWins.reviewEffort, 'max')
  assert.equal(resolveConfig({ reviewMaxTokens: '4096', reviewEffort: 'off' }, {}).reviewMaxTokens, 4096)

  const profiled = resolveConfig({
    profiles: {
      limited: { reviewMaxTokens: 4096, reviewEffort: 'off' },
      inherited: { model: 'plain' },
    },
  }, {})
  assert.equal(profiled.profiles.limited.reviewMaxTokens, 4096)
  assert.equal(profiled.profiles.limited.reviewEffort, 'off')
  assert.equal(profiled.profiles.inherited.reviewMaxTokens, undefined)
  assert.equal(profiled.profiles.inherited.reviewEffort, 'inherit')
})
