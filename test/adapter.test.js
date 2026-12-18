/**
 * The adapter end-to-end against an in-memory fetch: stream translation,
 * error codes, model resolution, and the exact wire body per dialect.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { QwenLocalAdapter } from '../src/adapter.js'

const CONFIG = {
  baseURL: 'http://local:8082/v1',
  model: 'qwen',
  apiKey: undefined,
  dialect: 'ninfer',
  contextWindow: 262144,
  maxTokens: 52428,
  thinkingBudgets: { low: 4096, medium: 8192, high: 12288, xhigh: 16384, max: 16384 },
  thinkingLevelMap: {},
  includeUsage: false,
  defaultEffort: 'medium',
}

const encoder = new TextEncoder()

/** Build a fake streaming (SSE) response from raw frame strings. */
function sseResponse(frames) {
  const body = (async function* () {
    for (const frame of frames) yield encoder.encode(frame)
  })()
  return {
    ok: true,
    status: 200,
    headers: { get: (name) => (name === 'content-type' ? 'text/event-stream' : null) },
    body,
    text: async () => frames.join(''),
  }
}

/** Build a fake non-streaming (JSON) response from a body object. */
function jsonResponse(body) {
  return {
    ok: true,
    status: 200,
    headers: { get: (name) => (name === 'content-type' ? 'application/json' : null) },
    body: null,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }
}

/** A fake fetch capturing every request. */
function fakeFetch(response) {
  const requests = []
  const fetch = async (url, init) => {
    requests.push({ url, init })
    return response
  }
  return { fetch, requests }
}

const options = () => ({
  provider: 'qwen38',
  model: 'qwen',
  reasoningEffort: 'medium',
  maxTokens: 52428,
  system: 'sys',
  messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  signal: new AbortController().signal,
})

test('stream: reasoning + text + usage with reasoning tokens, terminal finish', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"reasoning_content":"r1"}}]}\n\n',
    'data: {"choices":[{"delta":{"reasoning_content":"r2"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"hello"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":40,"total_tokens":52,"completion_tokens_details":{"reasoning_tokens":30}}}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const chunks = []
  for await (const chunk of adapter.stream(options())) chunks.push(chunk)

  const types = chunks.map((chunk) => `${chunk.type}:${chunk.index ?? ''}`)
  assert.deepEqual(types, ['block-start:0', 'reasoning-delta:0', 'reasoning-delta:0', 'block-start:1', 'text-delta:1', 'text-delta:1', 'block-end:0', 'block-end:1', 'usage:', 'finish:'])
  assert.deepEqual(chunks.find((c) => c.type === 'usage').usage,
    { inputTokens: 12, outputTokens: 40, totalTokens: 52, reasoningTokens: 30 })
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })

  // The exact wire body: ninfer dialect — effort top-level, kwargs only enable_thinking,
  // and the selected level's hard budget on the request.
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, 'http://local:8082/v1/chat/completions')
  const sent = JSON.parse(requests[0].init.body)
  assert.equal(sent.reasoning_effort, 'medium')
  assert.deepEqual(sent.chat_template_kwargs, { enable_thinking: true })
  assert.equal(sent.reasoning_budget_tokens, 8192)
  assert.equal(sent.max_tokens, 52428)
  assert.equal(sent.stream, true)
  assert.equal(sent.model, 'qwen')
  assert.deepEqual(sent.messages[0], { role: 'system', content: 'sys' })
  assert.deepEqual(sent.messages[1], { role: 'user', content: 'hi' })
  // Headers: attribution merged, content-type set, no auth without an api key.
  assert.equal(requests[0].init.headers['content-type'], 'application/json')
  assert.equal(requests[0].init.headers.accept, 'text/event-stream')
  assert.ok(!('authorization' in requests[0].init.headers))
})

test('stream: llamacpp dialect — effort in kwargs, budget top-level, usage requested', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, dialect: 'llamacpp', includeUsage: true, fetch })
  const chunks = []
  for await (const chunk of adapter.stream(options())) chunks.push(chunk)

  const sent = JSON.parse(requests[0].init.body)
  assert.ok(!('reasoning_effort' in sent))
  assert.deepEqual(sent.chat_template_kwargs, { enable_thinking: true, reasoning_effort: 'medium' })
  assert.equal(sent.reasoning_budget_tokens, 8192)
  assert.deepEqual(sent.stream_options, { include_usage: true })
  // length → max-tokens: a budget/truncation stop is not presented as complete.
  assert.deepEqual(chunks.at(-1).reason, { kind: 'max-tokens' })
})

test('stream: HTTP error surfaces with the stable code and status', async () => {
  const response = {
    ok: false,
    status: 400,
    headers: { get: () => 'text/plain' },
    text: async () => 'thinking_budget_capacity_insufficient',
    body: null,
  }
  const { fetch } = fakeFetch(response)
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(options())) { /* drain */ } })(),
    (error) => error.code === 'PROVIDER_HTTP_ERROR' && /HTTP 400/.test(error.message) && /thinking_budget_capacity_insufficient/.test(error.message),
  )
})

test('stream: a vision media-budget 400 classifies as CONTEXT_WINDOW_EXCEEDED', async () => {
  const response = {
    ok: false,
    status: 400,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify({
      error: {
        code: 'media_budget_exceeded',
        message: 'vision raw patches exceed processor budget',
        param: 'messages',
        type: 'invalid_request_error',
      },
    }),
    body: null,
  }
  const { fetch } = fakeFetch(response)
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(options())) { /* drain */ } })(),
    (error) => error.code === 'CONTEXT_WINDOW_EXCEEDED'
      && /HTTP 400/.test(error.message)
      && /media_budget_exceeded/.test(error.message),
  )
})

test('stream: transport failure surfaces as PROVIDER_UNREACHABLE; caller abort rethrows the cause', async () => {
  const boom = new Error('ECONNREFUSED')
  const failing = async () => { throw boom }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch: failing })
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(options())) { /* drain */ } })(),
    (error) => error.code === 'PROVIDER_UNREACHABLE' && error.cause === boom,
  )

  const controller = new AbortController()
  controller.abort()
  const aborting = async () => { throw boom }
  const abortingAdapter = new QwenLocalAdapter({ ...CONFIG, fetch: aborting })
  const abortOptions = { ...options(), signal: controller.signal }
  await assert.rejects(
    (async () => { for await (const _ of abortingAdapter.stream(abortOptions)) { /* drain */ } })(),
    (error) => error === boom,
  )
})

test('stream: non-streaming JSON answer is translated to the same chunk sequence', async () => {
  const body = {
    choices: [{ message: { content: 'done', reasoning_content: 'thought' }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 3, completion_tokens: 7 },
  }
  const { fetch } = fakeFetch(jsonResponse(body))
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const chunks = []
  for await (const chunk of adapter.stream(options())) chunks.push(chunk)
  const types = chunks.map((chunk) => chunk.type)
  assert.deepEqual(types, ['block-start', 'reasoning-delta', 'block-start', 'text-delta', 'block-end', 'block-end', 'usage', 'finish'])
  assert.deepEqual(chunks.at(-1).reason, { kind: 'stop' })
})

test('stream: an assistant image block is refused before any wire traffic', async () => {
  let called = false
  const fetch = async () => { called = true; return sseResponse([]) }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const badOptions = {
    ...options(),
    messages: [{ role: 'assistant', content: [{ type: 'image', attachment: { name: 'x' } }] }],
  }
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(badOptions)) { /* drain */ } })(),
    (error) => error.code === 'UNSUPPORTED_CONTENT',
  )
  assert.equal(called, false)
})

test('stream: a user-side reasoning block (subagent-settled notice) is dropped, not refused', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const settledOptions = {
    ...options(),
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: 'Background subagent abc finished.' },
        { type: 'text', text: 'Its closing message:' },
        { type: 'reasoning', text: 'The report has been accepted.\n' },
        { type: 'text', text: 'report body' },
      ],
    }],
  }
  const chunks = []
  for await (const chunk of adapter.stream(settledOptions)) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  const sent = JSON.parse(requests[0].init.body)
  const userMessage = sent.messages.find((message) => message.role === 'user')
  assert.equal(typeof userMessage.content, 'string')
  assert.ok(userMessage.content.includes('Background subagent abc finished.'))
  assert.ok(userMessage.content.includes('report body'))
  assert.ok(!userMessage.content.includes('The report has been accepted'))
})

test('stream: user image blocks resolve to image_url data URLs through the attachment service', async () => {
  const pngBytes = new Uint8Array([137, 80, 78, 73, 13, 10, 26, 10])
  const ref = { attachmentId: 'att-1', mediaType: 'image/png', bytes: 8, width: 2, height: 2, name: 'x.png' }
  const attachment = { readImage: async () => ({ ref, data: pngBytes }) }
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, attachment, fetch })
  const imageOptions = {
    ...options(),
    messages: [{ role: 'user', content: [{ type: 'text', text: 'look' }, { type: 'image', attachment: ref }] }],
  }
  const chunks = []
  for await (const chunk of adapter.stream(imageOptions)) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')

  const sent = JSON.parse(requests[0].init.body)
  const userMessage = sent.messages.find((message) => message.role === 'user')
  const imageEntry = userMessage.content.find((entry) => entry.type === 'image_url')
  const expected = `data:image/png;base64,${Buffer.from(pngBytes).toString('base64')}`
  assert.deepEqual(imageEntry, { type: 'image_url', image_url: { url: expected } })
  assert.ok(userMessage.content.some((entry) => entry.type === 'text' && entry.text === 'look'))
})

test('stream: a nested tool-result image resolves to a multimodal tool content array', async () => {
  const pngBytes = new Uint8Array([137, 80, 78, 73, 13, 10, 26, 10])
  const ref = { attachmentId: 'att-t1', mediaType: 'image/png', bytes: 8, width: 2, height: 2, name: 'shot.png' }
  const attachment = { readImage: async () => ({ ref, data: pngBytes }) }
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, attachment, fetch })
  const imageOptions = {
    ...options(),
    messages: [{ role: 'user', content: [{ type: 'tool-result', toolCallId: 'c9', content: [{ type: 'image', attachment: ref }] }] }],
  }
  const chunks = []
  for await (const chunk of adapter.stream(imageOptions)) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')

  const sent = JSON.parse(requests[0].init.body)
  const toolMessage = sent.messages.find((message) => message.role === 'tool')
  const expected = `data:image/png;base64,${Buffer.from(pngBytes).toString('base64')}`
  assert.deepEqual(toolMessage.content, [{ type: 'image_url', image_url: { url: expected } }])
})

test('stream: the attachment seam resolves live when the store arrives after construction', async () => {
  const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 57])
  const ref = { attachmentId: 'att-late', mediaType: 'image/png', bytes: 8, width: 2, height: 2, name: 'late.png' }
  // The settings seam supplies the store through a `ctx.inject` child fiber
  // whose callback runs after the adapter is constructed; the source closure
  // flips over only once the service is ready.
  let attachment
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter(() => ({ ...CONFIG, attachment, fetch }))
  // The store arrives after construction: a construction-time capture would
  // see `undefined` and degrade the image to a placeholder.
  attachment = { readImage: async () => ({ ref, data: pngBytes }) }
  const imageOptions = {
    ...options(),
    messages: [{ role: 'user', content: [{ type: 'image', attachment: ref }] }],
  }
  const chunks = []
  for await (const chunk of adapter.stream(imageOptions)) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  const sent = JSON.parse(requests[0].init.body)
  const userMessage = sent.messages.find((message) => message.role === 'user')
  const imageEntry = userMessage.content.find((entry) => entry.type === 'image_url')
  assert.deepEqual(imageEntry, { type: 'image_url', image_url: { url: `data:image/png;base64,${Buffer.from(pngBytes).toString('base64')}` } })
})

test('stream: an unreadable image degrades to the placeholder, the request still goes out', async () => {
  const ref = { attachmentId: 'att-2', mediaType: 'image/png', bytes: 4, width: 1, height: 1, name: 'gone.png' }
  const attachment = { readImage: async () => { throw new Error('store churn') } }
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch, requests } = fakeFetch(sseResponse(frames))
  const adapter = new QwenLocalAdapter({ ...CONFIG, attachment, fetch })
  const imageOptions = {
    ...options(),
    messages: [{ role: 'user', content: [{ type: 'image', attachment: ref }] }],
  }
  const chunks = []
  for await (const chunk of adapter.stream(imageOptions)) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  const sent = JSON.parse(requests[0].init.body)
  const userMessage = sent.messages.find((message) => message.role === 'user')
  assert.equal(typeof userMessage.content, 'string')
  assert.ok(userMessage.content.includes('[image: gone.png 1x1]'))
})

test('resolveModel: context capacity and the effort vocabulary with budgets', async () => {
  const adapter = new QwenLocalAdapter(CONFIG)
  const info = await adapter.resolveModel('qwen38', 'qwen')
  assert.equal(info.provider, 'qwen38')
  assert.equal(info.id, 'qwen')
  assert.deepEqual(info.context, { contextWindow: 262144 })
  assert.equal(info.defaultMaxTokens, 52428)
  assert.deepEqual(info.inputModalities, ['text', 'image'])
  const ids = info.reasoning.efforts.map((effort) => effort.id)
  assert.deepEqual(ids, ['off', 'low', 'medium', 'high', 'max'])
  const medium = info.reasoning.efforts.find((effort) => effort.id === 'medium')
  assert.equal(medium.budgetTokens, 8192)
  assert.equal(info.reasoning.defaultEffort, 'medium')
})

test('resolveModel: an undeclared defaultEffort leaves the selector Default row in place', async () => {
  const adapter = new QwenLocalAdapter({ ...CONFIG, defaultEffort: undefined })
  const info = await adapter.resolveModel('qwen38', 'qwen')
  assert.equal(info.reasoning.defaultEffort, undefined)
})

test('listModels: the configured model with text+image input modalities', async () => {
  const adapter = new QwenLocalAdapter(CONFIG)
  assert.deepEqual(await adapter.listModels('qwen38'),
    [{ provider: 'qwen38', id: 'qwen', name: 'qwen', inputModalities: ['text', 'image'] }])
})

test('listModels: the display name separates the selector label from the wire id', async () => {
  const adapter = new QwenLocalAdapter({ ...CONFIG, displayName: 'Qwen3.8-27B' })
  const models = await adapter.listModels('qwen38')
  assert.equal(models[0].id, 'qwen')
  assert.equal(models[0].name, 'Qwen3.8-27B')
})

test('imageRequestPricing: the NInfer patch formula per occurrence, empty priced text', () => {
  const adapter = new QwenLocalAdapter(CONFIG)
  // The meter prices durable ImageBlocks: dimensions live on the
  // attachment ref, not on the block.
  const images = [
    { type: 'image', attachment: { attachmentId: 'a', mediaType: 'image/png', width: 256, height: 256 } },
    { type: 'image', attachment: { attachmentId: 'b', mediaType: 'image/png', width: 1024, height: 1024 } },
    { type: 'image', attachment: { attachmentId: 'c', mediaType: 'image/jpeg', width: 2048, height: 1024 } },
    { type: 'image', attachment: { attachmentId: 'd', mediaType: 'image/png', width: 100, height: 50 } },
  ]
  const prices = adapter.imageRequestPricing('qwen38', 'qwen').priceImages(images)
  assert.deepEqual(
    prices.map((price) => price.visualTokens),
    [66, 1026, 2050, 10], // 256^2, 1024^2, 2048x1024, non-multiple ceil(100/32)*ceil(50/32)+2
  )
  assert.ok(prices.every((price) => price.text === ''))
})

test('imageRequestPricing: offloaded occurrences cost no visual tokens; missing dimensions never price NaN', () => {
  const adapter = new QwenLocalAdapter(CONFIG)
  const prices = adapter.imageRequestPricing('qwen38', 'qwen').priceImages([
    { type: 'image', attachment: { attachmentId: 'a', mediaType: 'image/png', width: 3840, height: 2160 }, offloaded: true },
    { type: 'image', attachment: { attachmentId: 'b', mediaType: 'image/png' } },
  ])
  assert.deepEqual(
    prices.map((price) => price.visualTokens),
    [0, 1026], // offloaded placeholder text; 1024x1024 guess for unknown dimensions
  )
  assert.ok(prices.every((price) => Number.isFinite(price.visualTokens)))
})

test('imageRequestPricing: the llama.cpp line prices every image at the server clamp maximum', () => {
  const adapter = new QwenLocalAdapter({ ...CONFIG, dialect: 'llamacpp' })
  const prices = adapter.imageRequestPricing('qwen38', 'qwen').priceImages([
    { type: 'image', attachment: { attachmentId: 'a', mediaType: 'image/png', width: 64, height: 64 } },
    { type: 'image', attachment: { attachmentId: 'b', mediaType: 'image/jpeg', width: 4096, height: 2160 } },
  ])
  assert.deepEqual(
    prices.map((price) => [price.visualTokens, price.text]),
    [[1536, ''], [1536, '']],
  )
})

/**
 * Drain a stream, keeping what it yielded before it failed.
 * @returns {{ chunks: object[], error: unknown }}
 */
async function drain(adapter) {
  const chunks = []
  try {
    for await (const chunk of adapter.stream(options())) chunks.push(chunk)
  } catch (error) {
    return { chunks, error }
  }
  return { chunks, error: undefined }
}

test('stream: a body that ends mid-answer without a finish_reason fails as a protocol error, not a stop', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"reasoning_content":"thinking"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"The slope is 0.00"}}]}\n\n',
    // The connection then closes cleanly: no finish_reason, no [DONE].
  ]
  const { fetch } = fakeFetch(sseResponse(frames))
  const { chunks, error } = await drain(new QwenLocalAdapter({ ...CONFIG, fetch }))
  assert.equal(error?.code, 'PROVIDER_PROTOCOL_ERROR')
  assert.match(error.message, /without a finish_reason/)
  assert.ok(!chunks.some((chunk) => chunk.type === 'finish'), 'no finish is reported for an incomplete stream')
})

test('stream: [DONE] without a finish_reason fails as a protocol error', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"content":"partial"}}]}\n\n',
    'data: [DONE]\n\n',
  ]
  const { fetch } = fakeFetch(sseResponse(frames))
  const { chunks, error } = await drain(new QwenLocalAdapter({ ...CONFIG, fetch }))
  assert.equal(error?.code, 'PROVIDER_PROTOCOL_ERROR')
  assert.ok(!chunks.some((chunk) => chunk.type === 'finish'))
})

test('stream: a tool call cut off mid-arguments is not delivered as a complete call', async () => {
  const frames = [
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"bash","arguments":""}}]}}]}\n\n',
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\\"command\\": \\"rm -rf corella-pl"}}]}}]}\n\n',
  ]
  const { fetch } = fakeFetch(sseResponse(frames))
  const { chunks, error } = await drain(new QwenLocalAdapter({ ...CONFIG, fetch }))
  assert.equal(error?.code, 'PROVIDER_PROTOCOL_ERROR')
  assert.ok(!chunks.some((chunk) => chunk.type === 'finish'))
  assert.ok(
    !chunks.some((chunk) => chunk.type === 'block-end' && chunk.block?.type === 'tool-call'),
    'the truncated tool call is never closed as a complete block',
  )
})

test('resolveModel: declares the in-history toolUpdate capability (#9)', async () => {
  const info = await new QwenLocalAdapter(CONFIG).resolveModel('qwen38', 'qwen')
  assert.equal(info.toolUpdate, 'in-history')
})
test('stream: field rejection falls back to another generic wire routing automatically', async () => {
  const bodies = []
  let calls = 0
  const errBody = '{"error":{"message":"unknown field reasoning_budget_tokens","type":"invalid_request_error"}}'
  const fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body))
    calls += 1
    if (calls === 1) {
      return {
        ok: false, status: 400,
        headers: { get: () => 'application/json' }, body: null,
        text: async () => errBody, json: async () => JSON.parse(errBody),
      }
    }
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const chunks = []
  for await (const chunk of adapter.stream(options())) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(bodies.length, 2)
  assert.equal(bodies[0].reasoning_budget_tokens, 8192)
  assert.equal(bodies[1].thinking_budget, 8192)
  assert.equal('reasoning_budget_tokens' in bodies[1], false)
  assert.equal(bodies[1].reasoning_effort, 'medium')
})

test('stream: a context-length 400 is never retried as field routing', async () => {
  let calls = 0
  const fetch = async () => {
    calls += 1
    return {
      ok: false, status: 400,
      headers: { get: () => 'application/json' }, body: null,
      text: async () => '{"error":{"message":"context_length_exceeded: maximum context length is 262144","type":"invalid_request_error"}}',
      json: async () => ({}),
    }
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(options())) { /* drain */ } })(),
    (error) => error.code === 'PROVIDER_HTTP_ERROR',
  )
  assert.equal(calls, 1)
})
test('resolveModel: the exposed four thinking tiers in order off/low/medium/high/max', async () => {
  const adapter = new QwenLocalAdapter({
    ...CONFIG,
    thinkingBudgets: { low: 2048, medium: 4096, high: 6144, xhigh: 8192, max: 8192 },
  })
  const info = await adapter.resolveModel('qwen38', 'qwen')
  assert.deepEqual(info.reasoning.efforts.map((effort) => effort.id), ['off', 'low', 'medium', 'high', 'max'])
  assert.equal(info.reasoning.efforts.find((effort) => effort.id === 'max').budgetTokens, 8192)
  assert.equal(info.reasoning.defaultEffort, 'medium')
})
test('stream: effort-value rejection learns the supported list, maps via nearest-higher, retries, then remembers', async () => {
  const bodies = []
  let calls = 0
  const detail = '{"error":{"message":"Supported types are xhigh (default), medium, and low","type":"invalid_request_error"}}'
  const fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body))
    calls += 1
    if (calls === 1) {
      return {
        ok: false, status: 400,
        headers: { get: () => 'application/json' }, body: null,
        text: async () => detail, json: async () => JSON.parse(detail),
      }
    }
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  const highOptions = { ...options(), reasoningEffort: 'high' }
  const first = []
  for await (const chunk of adapter.stream(highOptions)) first.push(chunk)
  assert.equal(first.at(-1).type, 'finish')
  assert.equal(bodies.length, 2)
  assert.equal(bodies[0].reasoning_effort, 'high')
  assert.equal(bodies[1].reasoning_effort, 'xhigh')

  // The learned map survives on the adapter: the next request sends the mapped
  // name immediately with no extra validation round-trip.
  const second = []
  for await (const chunk of adapter.stream(highOptions)) second.push(chunk)
  assert.equal(second.at(-1).type, 'finish')
  assert.equal(bodies.length, 3)
  assert.equal(bodies[2].reasoning_effort, 'xhigh')
})

test('stream: a non-effort 400 never triggers effort learning', async () => {
  let calls = 0
  const fetch = async () => {
    calls += 1
    return {
      ok: false, status: 400,
      headers: { get: () => 'application/json' }, body: null,
      text: async () => '{"error":{"message":"context_length_exceeded: maximum context length is 262144","type":"invalid_request_error"}}',
      json: async () => ({}),
    }
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
  await assert.rejects(
    (async () => { for await (const _ of adapter.stream(options())) { /* drain */ } })(),
    (error) => error.code === 'PROVIDER_HTTP_ERROR',
  )
  assert.equal(calls, 1)
})
test('resolveModel: background /v1/models metadata teaches the effort map without a generation request', async () => {
  const sent = []
  let metaCalls = 0
  const fetch = async (url, init) => {
    if (String(url).endsWith('/models')) {
      metaCalls += 1
      return {
        ok: true,
        json: async () => ({ data: [{ id: 'qwen', reasoning: { supported_efforts: ['max', 'high', 'low'] } }] }),
      }
    }
    sent.push(JSON.parse(init.body))
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, baseURL: 'http://fake.local/v1', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  await adapter.resolveModel('qwen38', 'qwen')
  await new Promise((resolve) => setTimeout(resolve, 30))
  const chunks = []
  for await (const chunk of adapter.stream({ ...options(), reasoningEffort: 'medium' })) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(metaCalls, 1)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].reasoning_effort, 'high')
})
test('stream: model-family hints map standard tiers when no manual map or discovered list exists', async () => {
  const sent = []
  const fetch = async (_url, init) => {
    sent.push(JSON.parse(init.body))
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const deepseek = new QwenLocalAdapter({ ...CONFIG, model: 'DeepSeek-V4.1-Flash', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  for (const [effort, expected] of [['low', 'low'], ['medium', 'high'], ['high', 'high'], ['xhigh', 'max'], ['max', 'max']]) {
    const chunks = []
    for await (const chunk of deepseek.stream({ ...options(), reasoningEffort: effort })) chunks.push(chunk)
    assert.equal(chunks.at(-1).type, 'finish')
    assert.equal(sent.at(-1).reasoning_effort, expected)
  }
  sent.length = 0
  const qwen38 = new QwenLocalAdapter({ ...CONFIG, model: 'Qwen3.8-Flash-Next', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  const high = []
  for await (const chunk of qwen38.stream({ ...options(), reasoningEffort: 'high' })) high.push(chunk)
  assert.equal(high.at(-1).type, 'finish')
  assert.equal(sent.at(-1).reasoning_effort, 'xhigh')
  sent.length = 0
  // Qwen4 supports only xhigh/high/low/off: medium folds to high, max folds to xhigh.
  const qwen4 = new QwenLocalAdapter({ ...CONFIG, model: 'Qwen4-35B-A3B', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  for (const [effort, expected] of [['low', 'low'], ['medium', 'high'], ['high', 'high'], ['xhigh', 'xhigh'], ['max', 'xhigh']]) {
    const chunks = []
    for await (const chunk of qwen4.stream({ ...options(), reasoningEffort: effort })) chunks.push(chunk)
    assert.equal(chunks.at(-1).type, 'finish')
    assert.equal(sent.at(-1).reasoning_effort, expected)
  }
  sent.length = 0
  // MiniMax M3.1 Flash supports the standard low/medium/high/xhigh/max ladder.
  const minimax = new QwenLocalAdapter({ ...CONFIG, model: 'MiniMax-M3.1-Flash', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  for (const [effort, expected] of [['low', 'low'], ['medium', 'medium'], ['high', 'high'], ['xhigh', 'xhigh'], ['max', 'max']]) {
    const chunks = []
    for await (const chunk of minimax.stream({ ...options(), reasoningEffort: effort })) chunks.push(chunk)
    assert.equal(chunks.at(-1).type, 'finish')
    assert.equal(sent.at(-1).reasoning_effort, expected)
  }
  sent.length = 0
  const manual = new QwenLocalAdapter({ ...CONFIG, model: 'DeepSeek-V4.1-Flash', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: { medium: 'low' }, fetch })
  for await (const chunk of manual.stream({ ...options(), reasoningEffort: 'medium' })) { /* drain */ }
  assert.equal(sent.at(-1).reasoning_effort, 'low')
})
test('stream: an unlisted model falls back to broadly supported effort values (max→high) until discovery teaches otherwise', async () => {
  const sent = []
  const fetch = async (_url, init) => {
    sent.push(JSON.parse(init.body))
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, model: 'custom-local-llm', dialect: 'llamacpp', effortField: 'top', thinkingLevelMap: {}, fetch })
  const chunks = []
  for await (const chunk of adapter.stream({ ...options(), reasoningEffort: 'max' })) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(sent.at(-1).reasoning_effort, 'high')
})
test('stream: effortControl off still sends the mapped effort name and thinking, only omitting the budget cap', async () => {
  const sent = []
  const fetch = async (_url, init) => {
    sent.push(JSON.parse(init.body))
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new QwenLocalAdapter({
    ...CONFIG, dialect: 'llamacpp', effortField: 'top', effortControl: false,
    thinkingLevelMap: { medium: 'high' }, fetch,
  })
  const chunks = []
  for await (const chunk of adapter.stream({ ...options(), reasoningEffort: 'medium' })) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  const body = sent.at(-1)
  assert.equal(body.reasoning_effort, 'high')
  assert.equal(body.chat_template_kwargs.enable_thinking, true)
  assert.equal(body.chat_template_kwargs.reasoning_effort, undefined)
  assert.equal('reasoning_budget_tokens' in body, false)
  assert.equal('thinking_budget' in body, false)
})

test('resolveModel: effortControl off still exposes the effort ladder (only the budget cap is gated)', async () => {
  const adapter = new QwenLocalAdapter({ ...CONFIG, effortControl: false })
  const info = await adapter.resolveModel('qwen38', 'qwen')
  assert.deepEqual(info.reasoning?.efforts.map((effort) => effort.id), ['off', 'low', 'medium', 'high', 'max'])
  assert.equal(info.reasoning?.defaultEffort, 'medium')
  assert.equal(info.toolUpdate, 'in-history')
})

test('profiles: catalog lists each alias, resolveModel reads its metadata, stream uses its server and sends its wire model', async () => {
  const posts = []
  const fetch = async (url, init) => {
    if (init?.method === 'POST') {
      posts.push({ url, body: JSON.parse(init.body) })
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
        'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ])
    }
    return { ok: false, status: 404, headers: { get: () => '' }, text: async () => '', json: async () => ({}) }
  }
  const fast = {
    ...CONFIG, model: 'wire-fast', displayName: 'Fast Q', baseURL: 'http://fast:9000/v1',
    dialect: 'llamacpp', effortField: 'top', budgetField: 'reasoning_budget_tokens',
    thinkingBudgets: { low: 2048, medium: 4096, high: 8192, xhigh: 16384, max: 16384 },
    thinkingLevelMap: { medium: 'high' }, contextWindow: 200000, maxTokens: 30000,
    defaultEffort: 'medium', effortControl: true, includeUsage: false,
  }
  const adapter = new QwenLocalAdapter({
    ...CONFIG, model: 'legacy-main', displayName: 'Legacy', baseURL: 'http://legacy:8082/v1',
    thinkingLevelMap: {}, fetch, profiles: { 'local-fast': fast },
  })

  const models = await adapter.listModels('qwen38')
  assert.deepEqual(models.map((model) => [model.id, model.name]), [['legacy-main', 'Legacy'], ['local-fast', 'Fast Q']])

  const info = await adapter.resolveModel('qwen38', 'local-fast')
  assert.equal(info.name, 'Fast Q')
  assert.equal(info.context.contextWindow, 200000)
  assert.equal(info.defaultMaxTokens, 30000)
  assert.equal(info.reasoning.defaultEffort, 'medium')

  const chunks = []
  for await (const chunk of adapter.stream({ ...options(), model: 'local-fast', reasoningEffort: 'medium' })) chunks.push(chunk)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(posts.length, 1)
  assert.equal(posts[0].url, 'http://fast:9000/v1/chat/completions')
  assert.equal(posts[0].body.model, 'wire-fast')
  assert.equal(posts[0].body.reasoning_effort, 'high')
  assert.equal(posts[0].body.chat_template_kwargs.enable_thinking, true)
  assert.equal(posts[0].body.reasoning_budget_tokens, 4096)
})