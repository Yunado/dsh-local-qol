/** Experimental reviewer controls: opt-in output cap and effort override for auto-review only. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { QwenLocalAdapter } from '../src/adapter.js'
import { buildQwenBody } from '../src/wire.js'

const encoder = new TextEncoder()
const REVIEW_MESSAGES = [{ role: 'user', content: [{ type: 'text', text: 'review this pending call' }] }]

const NINFER = {
  dialect: 'ninfer',
  thinkingBudgets: { low: 1024, medium: 2048, high: 8192, xhigh: 16384, max: 16384 },
  thinkingLevelMap: {},
  includeUsage: false,
  effortField: 'top',
  budgetField: 'reasoning_budget_tokens',
}

const LLAMACPP = {
  ...NINFER,
  dialect: 'llamacpp',
  effortField: 'kwargs',
  includeUsage: true,
}

const TABBYAPI = { ...NINFER, dialect: 'tabbyapi' }
const OMLX = { ...NINFER, dialect: 'omlx', budgetField: 'thinking_budget' }

function reviewOptions(extra = {}) {
  return {
    provider: 'qwen38',
    model: 'qwen',
    system: 'strict reviewer instructions',
    messages: REVIEW_MESSAGES,
    temperature: 0,
    reasoningEffort: 'medium',
    maxTokens: 125829,
    sessionId: 'session-alpha',
    purpose: 'auto-review',
    signal: new AbortController().signal,
    ...extra,
  }
}

function sseResponse() {
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  return {
    ok: true,
    status: 200,
    headers: { get: name => (name === 'content-type' ? 'text/event-stream' : null) },
    body: (async function* () {
      for (const frame of frames) yield encoder.encode(frame)
    })(),
    text: async () => frames.join(''),
  }
}

test('review controls: absent/off/inherit configs keep the auto-review body byte-identical to v0.4.5', () => {
  const options = reviewOptions()
  for (const config of [NINFER, LLAMACPP, TABBYAPI, OMLX]) {
    const baseline = buildQwenBody(options, 'qwen', config)
    assert.equal(baseline.max_tokens, 125829)
    assert.equal(baseline.reasoning_effort ?? baseline.chat_template_kwargs.reasoning_effort, 'medium')
    assert.equal(baseline.chat_template_kwargs.enable_thinking, true)
    assert.equal(
      baseline.chat_template_kwargs.reasoning_effort,
      config.dialect === 'llamacpp' ? 'medium' : undefined,
    )
    assert.equal(baseline.reasoning_budget_tokens ?? baseline.thinking_budget, 2048)
    for (const variant of [
      { ...config, reviewMaxTokens: undefined, reviewEffort: undefined },
      { ...config, reviewMaxTokens: 0, reviewEffort: 'inherit' },
    ]) {
      const body = buildQwenBody(options, 'qwen', variant)
      assert.deepEqual(body, baseline)
      assert.equal(JSON.stringify(body), JSON.stringify(baseline))
    }
  }
})

test('review cap: positive reviewMaxTokens bounds only auto-review output and keeps thinking and effort intact', () => {
  const baseline = buildQwenBody(reviewOptions(), 'qwen', NINFER)
  const capped = buildQwenBody(reviewOptions(), 'qwen', { ...NINFER, reviewMaxTokens: 4096 })
  assert.equal(capped.max_tokens, 4096)
  const { max_tokens: _baselineMax, ...baselineRest } = baseline
  const { max_tokens: _cappedMax, ...cappedRest } = capped
  assert.deepEqual(cappedRest, baselineRest)
  assert.equal(capped.reasoning_effort, 'medium')
  assert.deepEqual(capped.chat_template_kwargs, { enable_thinking: true })
  assert.equal(capped.reasoning_budget_tokens, 2048)

  // Never enlarge a smaller caller/profile limit.
  assert.equal(buildQwenBody(reviewOptions({ maxTokens: 2048 }), 'qwen', { ...NINFER, reviewMaxTokens: 4096 }).max_tokens, 2048)
  assert.equal(buildQwenBody(reviewOptions({ maxTokens: 0 }), 'qwen', { ...NINFER, reviewMaxTokens: 4096 }).max_tokens, 0)
  // Missing caller cap falls back to the profile cap before applying the reviewer cap.
  assert.equal(buildQwenBody(
    (() => { const options = reviewOptions(); delete options.maxTokens; return options })(),
    'qwen',
    { ...NINFER, maxTokens: 32768, reviewMaxTokens: 4096 },
  ).max_tokens, 4096)
  assert.equal(buildQwenBody(
    (() => { const options = reviewOptions(); delete options.maxTokens; return options })(),
    'qwen',
    { ...NINFER, maxTokens: 2048, reviewMaxTokens: 4096 },
  ).max_tokens, 2048)
})

test('review cap: ordinary chat, compaction, session-title and other purposes ignore reviewMaxTokens', () => {
  for (const purpose of [undefined, 'compaction', 'session-title', 'custom-purpose']) {
    const options = reviewOptions({ purpose, maxTokens: purpose === 'compaction' ? 8192 : 125829 })
    const plain = buildQwenBody(options, 'qwen', NINFER)
    const withSetting = buildQwenBody(options, 'qwen', { ...NINFER, reviewMaxTokens: 4096, reviewEffort: 'off' })
    assert.deepEqual(withSetting, plain, `purpose ${String(purpose)} changed`)
    assert.equal(withSetting.max_tokens === 4096, false)
  }
})

test('reviewEffort: off disables reviewer thinking and omits effort fields and budgets across every dialect', () => {
  for (const config of [NINFER, LLAMACPP, TABBYAPI, OMLX]) {
    const body = buildQwenBody(reviewOptions(), 'qwen', { ...config, reviewEffort: 'off', reviewMaxTokens: 4096 })
    assert.equal(body.chat_template_kwargs.enable_thinking, false)
    assert.equal(body.chat_template_kwargs.reasoning_effort, undefined)
    assert.equal(body.reasoning_effort, undefined)
    assert.equal(body.reasoning_budget_tokens, undefined)
    assert.equal(body.thinking_budget, undefined)
    assert.equal(body.max_tokens, 4096)
    assert.equal(body.tools, undefined)
    assert.equal(body.tool_choice, undefined)
    assert.equal(body.temperature, 0)
  }
})

test('reviewEffort: explicit tiers override only reviewer effort and reuse the mapped budget', () => {
  for (const [effort, budget] of [['low', 1024], ['medium', 2048], ['high', 8192], ['max', 16384]]) {
    const body = buildQwenBody(reviewOptions({ reasoningEffort: 'medium' }), 'qwen', { ...NINFER, reviewEffort: effort })
    assert.equal(body.reasoning_effort, effort)
    assert.equal(body.chat_template_kwargs.enable_thinking, true)
    assert.equal(body.chat_template_kwargs.reasoning_effort, undefined)
    assert.equal(body.reasoning_budget_tokens, budget)
    assert.equal(body.max_tokens, 125829)
  }
  const mapped = buildQwenBody(reviewOptions(), 'qwen', {
    ...NINFER,
    reviewEffort: 'max',
    thinkingLevelMap: { max: 'ultra-custom' },
    reviewMaxTokens: 4096,
  })
  assert.equal(mapped.reasoning_effort, 'ultra-custom')
  assert.equal(mapped.reasoning_budget_tokens, 16384)
  assert.equal(mapped.max_tokens, 4096)
})

test('reviewEffort: inherit preserves the runtime-default effort and ordinary purposes never read the setting', () => {
  const inherited = buildQwenBody(reviewOptions({ reasoningEffort: 'high' }), 'qwen', { ...NINFER, reviewEffort: 'inherit' })
  assert.equal(inherited.reasoning_effort, 'high')
  assert.equal(inherited.reasoning_budget_tokens, 8192)
  assert.equal(inherited.chat_template_kwargs.enable_thinking, true)

  for (const purpose of [undefined, 'compaction', 'session-title', 'custom-purpose']) {
    const options = reviewOptions({ purpose, reasoningEffort: 'medium' })
    const plain = buildQwenBody(options, 'qwen', NINFER)
    const configured = buildQwenBody(options, 'qwen', { ...NINFER, reviewEffort: 'off', reviewMaxTokens: 4096 })
    assert.deepEqual(configured, plain)
    assert.equal(configured.reasoning_effort, purpose === 'compaction' || purpose === 'session-title' ? undefined : 'medium')
  }
  const toolChoice = buildQwenBody({
    ...reviewOptions(), purpose: 'compaction',
    tools: [{ name: 'probe', description: 'probe', parameters: { type: 'object', properties: {} } }],
  }, 'qwen', { ...NINFER, reviewEffort: 'off' })
  assert.equal(toolChoice.tool_choice, 'none')
})

test('adapter: auto-review wire carries the cap/effort override and still carries the raw session affinity hint', async () => {
  const requests = []
  const fetch = async (url, init) => {
    requests.push({ url, init })
    return sseResponse()
  }
  const config = {
    baseURL: 'http://review.local:8080/v1',
    model: 'qwen',
    apiKey: 'review-test-key',
    dialect: 'ninfer',
    contextWindow: 131072,
    maxTokens: 125829,
    thinkingBudgets: { low: 1024, medium: 2048, high: 8192, max: 16384 },
    thinkingLevelMap: {},
    includeUsage: false,
    defaultEffort: 'medium',
    reviewEffort: 'low',
    reviewMaxTokens: 4096,
    fetch,
  }
  const adapter = new QwenLocalAdapter(config)
  const chunks = []
  for await (const chunk of adapter.stream(reviewOptions())) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(requests.length, 1)
  const { url, init } = requests[0]
  assert.equal(url, 'http://review.local:8080/v1/chat/completions')
  assert.equal(init.headers['x-session-id'], 'session-alpha')
  assert.equal(init.headers.authorization, 'Bearer review-test-key')
  assert.equal(init.headers['content-type'], 'application/json')
  const body = JSON.parse(init.body)
  assert.equal(body.max_tokens, 4096)
  assert.equal(body.reasoning_effort, 'low')
  assert.equal(body.reasoning_budget_tokens, 1024)
  assert.deepEqual(body.chat_template_kwargs, { enable_thinking: true })
  assert.equal(JSON.stringify(body.messages), JSON.stringify([{ role: 'system', content: 'strict reviewer instructions' }, { role: 'user', content: 'review this pending call' }]))

  // Off is an explicit wire-level switch, not a header change or tool schema rewrite.
  const offRequests = []
  const offAdapter = new QwenLocalAdapter({
    ...config,
    reviewEffort: 'off',
    reviewMaxTokens: 4096,
    fetch: async (requestUrl, init) => {
      offRequests.push({ url: requestUrl, init })
      return sseResponse()
    },
  })
  for await (const _chunk of offAdapter.stream(reviewOptions())) { /* drain */ }
  assert.equal(offRequests.length, 1)
  assert.equal(offRequests[0].init.headers['x-session-id'], 'session-alpha')
  const offBody = JSON.parse(offRequests[0].init.body)
  assert.equal(offBody.max_tokens, 4096)
  assert.equal(offBody.chat_template_kwargs.enable_thinking, false)
  assert.equal('reasoning_effort' in offBody, false)
  assert.equal('reasoning_budget_tokens' in offBody, false)
  assert.equal('thinking_budget' in offBody, false)
})

test('adapter: ordinary conversation is byte-identical with review controls configured', async () => {
  const base = {
    baseURL: 'http://review.local:8080/v1',
    model: 'qwen',
    dialect: 'ninfer',
    contextWindow: 131072,
    maxTokens: 32768,
    thinkingBudgets: { low: 1024, medium: 2048, high: 8192, max: 16384 },
    thinkingLevelMap: {},
    includeUsage: false,
    defaultEffort: 'medium',
  }
  const options = { ...reviewOptions(), purpose: undefined, sessionId: 'session-alpha' }
  const send = async config => {
    const requests = []
    const adapter = new QwenLocalAdapter({
      ...config,
      fetch: async (url, init) => {
        requests.push({ url, init })
        return sseResponse()
      },
    })
    for await (const _chunk of adapter.stream(options)) { /* drain */ }
    return requests[0]
  }
  const plain = await send(base)
  const configured = await send({ ...base, reviewMaxTokens: 4096, reviewEffort: 'off' })
  assert.equal(configured.url, plain.url)
  assert.equal(configured.init.method, plain.init.method)
  assert.equal(configured.init.body, plain.init.body)
  assert.deepEqual(configured.init.headers, plain.init.headers)
  assert.equal(JSON.parse(configured.init.body).max_tokens, 125829)
  assert.equal(JSON.parse(configured.init.body).reasoning_effort, 'medium')
})
