/**
 * Optional x-session-id affinity hint on chat requests: eligibility by purpose
 * and session id, header preservation, retry coverage, probe exclusion, and
 * byte-identical request bodies compared with the no-hint path.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { attributionHeaders } from '@deepseek-ai/dsh-llm'
import { QwenLocalAdapter } from '../src/adapter.js'
import { requestHeaders } from '../src/wire.js'

const CONFIG = {
  baseURL: 'http://affinity-test.local:8080/v1',
  model: 'affinity-model',
  apiKey: 'local-test-key',
  dialect: 'ninfer',
  contextWindow: 131072,
  maxTokens: 32768,
  thinkingBudgets: { low: 1024, medium: 4096, high: 8192, max: 16384 },
  thinkingLevelMap: {},
  includeUsage: false,
  defaultEffort: 'medium',
}

const SESSION_ID = 'AbC-raw_Session:42/KeepCase'
const encoder = new TextEncoder()

/** Expected body for the ordinary request fixture below. */
const EXPECTED_CHAT_BODY = {
  model: 'affinity-model',
  messages: [
    { role: 'system', content: 'sys' },
    { role: 'user', content: 'hello' },
  ],
  stream: true,
  max_tokens: 8192,
  reasoning_effort: 'medium',
  chat_template_kwargs: { enable_thinking: true },
  reasoning_budget_tokens: 4096,
}

/** Minimal successful SSE response. */
function sseResponse() {
  const frames = [
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    'data: [DONE]\n\n',
  ]
  return {
    ok: true,
    status: 200,
    headers: { get: (name) => (name === 'content-type' ? 'text/event-stream' : null) },
    body: (async function* () {
      for (const frame of frames) yield encoder.encode(frame)
    })(),
    text: async () => frames.join(''),
  }
}

/** Minimal HTTP error response carrying a server detail string. */
function errorResponse(status, detail) {
  return {
    ok: false,
    status,
    headers: { get: () => 'application/json' },
    body: null,
    text: async () => detail,
    json: async () => JSON.parse(detail),
  }
}

function chatOptions(extra = {}) {
  return {
    provider: 'affinity-test',
    model: CONFIG.model,
    reasoningEffort: 'medium',
    maxTokens: 8192,
    system: 'sys',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }],
    signal: new AbortController().signal,
    ...extra,
  }
}

async function drain(adapter, options) {
  const chunks = []
  for await (const chunk of adapter.stream(options)) chunks.push(chunk)
  return chunks
}

/** Run one request against a capturing fetch and return the single exchange. */
async function exchange(options, config = {}) {
  const requests = []
  const fetch = async (url, init) => {
    requests.push({ url, init })
    return sseResponse()
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, ...config, fetch })
  const chunks = await drain(adapter, options)
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(requests.length, 1)
  return requests[0]
}

/** Expected pre-existing headers for one chat POST under CONFIG. */
function baselineHeaders(config = CONFIG) {
  return requestHeaders(attributionHeaders(), config.apiKey || undefined)
}

test('stream: ordinary conversation sends the raw string session id as x-session-id', async () => {
  const withoutHint = await exchange(chatOptions())
  const withHint = await exchange(chatOptions({ sessionId: SESSION_ID }))

  assert.equal(withHint.url, 'http://affinity-test.local:8080/v1/chat/completions')
  assert.equal(withHint.init.method, 'POST')
  assert.equal(typeof withHint.init.headers['x-session-id'], 'string')
  assert.equal(withHint.init.headers['x-session-id'], SESSION_ID)
  assert.deepEqual(withHint.init.headers, {
    ...withoutHint.init.headers,
    'x-session-id': SESSION_ID,
  })
  assert.equal(withHint.init.headers.authorization, 'Bearer local-test-key')
  assert.equal(withHint.init.headers['content-type'], 'application/json')
  assert.equal(withHint.init.headers.accept, 'text/event-stream')
  assert.equal(withHint.init.headers['user-agent'], attributionHeaders()['user-agent'])

  assert.equal(withoutHint.init.body, JSON.stringify(EXPECTED_CHAT_BODY))
  assert.equal(withHint.init.body, withoutHint.init.body)
  assert.equal(withHint.init.body.includes(SESSION_ID), false)
})

test('stream: auto-review sends the raw string session id as x-session-id', async () => {
  const withoutHint = await exchange(chatOptions({ purpose: 'auto-review' }))
  const withHint = await exchange(chatOptions({ purpose: 'auto-review', sessionId: SESSION_ID }))

  assert.equal(withHint.init.headers['x-session-id'], SESSION_ID)
  assert.deepEqual(withHint.init.headers, {
    ...withoutHint.init.headers,
    'x-session-id': SESSION_ID,
  })
  assert.equal(withoutHint.init.body, JSON.stringify(EXPECTED_CHAT_BODY))
  assert.equal(withHint.init.body, withoutHint.init.body)
  assert.equal(withHint.init.body.includes(SESSION_ID), false)
})

for (const purpose of ['compaction', 'session-title']) {
  test(`stream: ${purpose} purpose omits x-session-id even with a session id`, async () => {
    const withoutHint = await exchange(chatOptions({ purpose }))
    const withHint = await exchange(chatOptions({ purpose, sessionId: SESSION_ID }))

    assert.equal('x-session-id' in withoutHint.init.headers, false)
    assert.equal('x-session-id' in withHint.init.headers, false)
    assert.deepEqual(withHint.init.headers, withoutHint.init.headers)
    assert.equal(withHint.init.body, withoutHint.init.body)
    assert.equal(withHint.init.headers.authorization, 'Bearer local-test-key')
    assert.equal(withHint.init.headers['content-type'], 'application/json')
    assert.equal(withHint.init.headers.accept, 'text/event-stream')
  })
}

test('stream: any non-eligible purpose omits x-session-id when a session id exists', async () => {
  const withoutHint = await exchange(chatOptions({ purpose: 'custom-purpose' }))
  const withHint = await exchange(chatOptions({ purpose: 'custom-purpose', sessionId: SESSION_ID }))

  assert.equal('x-session-id' in withHint.init.headers, false)
  assert.deepEqual(withHint.init.headers, withoutHint.init.headers)
  assert.equal(withHint.init.body, withoutHint.init.body)
})

for (const purpose of [undefined, 'auto-review']) {
  for (const sessionIdForm of ['omitted', 'undefined']) {
    test(`stream: no session id (${sessionIdForm}, purpose=${String(purpose)}) omits x-session-id and changes nothing`, async () => {
      const options = chatOptions(purpose === undefined ? {} : { purpose })
      if (sessionIdForm === 'undefined') options.sessionId = undefined
      const request = await exchange(options)

      assert.equal('x-session-id' in request.init.headers, false)
      assert.deepEqual(Object.keys(request.init.headers), Object.keys(baselineHeaders()))
      assert.deepEqual(request.init.headers, baselineHeaders())
      assert.equal(request.url, `${CONFIG.baseURL}/chat/completions`)
      assert.equal(request.init.method, 'POST')
      assert.equal(request.init.body, JSON.stringify(EXPECTED_CHAT_BODY))
      assert.equal(request.init.signal instanceof AbortSignal, true)
    })
  }
}

test('stream: field-routing fallback sends the same x-session-id on the main POST and every retry', async () => {
  const detail = '{"error":{"message":"unknown field reasoning_budget_tokens","type":"invalid_request_error"}}'

  const run = async (sessionIdForm) => {
    const requests = []
    const fetch = async (_url, init) => {
      requests.push(init)
      if (requests.length === 1) return errorResponse(400, detail)
      return sseResponse()
    }
    const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
    const extra = sessionIdForm === 'present' ? { sessionId: SESSION_ID } : {}
    const chunks = await drain(adapter, chatOptions(extra))
    assert.equal(chunks.at(-1).type, 'finish')
    return requests
  }

  const plain = await run('absent')
  const hinted = await run('present')
  assert.equal(plain.length, 2)
  assert.equal(hinted.length, 2)
  assert.equal(hinted[0].headers['x-session-id'], SESSION_ID)
  assert.equal(hinted[1].headers['x-session-id'], SESSION_ID)
  assert.deepEqual(hinted[1].headers, hinted[0].headers)
  for (const [index, request] of hinted.entries()) {
    assert.equal('x-session-id' in plain[index].headers, false)
    assert.deepEqual(request.headers, {
      ...plain[index].headers,
      'x-session-id': SESSION_ID,
    })
    assert.equal(request.body, plain[index].body)
  }
  assert.notEqual(hinted[0].body, hinted[1].body)
  assert.deepEqual(
    hinted.map((request) => JSON.parse(request.body)).map((body) => Object.keys(body).filter((key) => key.includes('budget'))),
    [['reasoning_budget_tokens'], ['thinking_budget']],
  )
})

test('stream: effort-discovery retry sends the same x-session-id on both attempts with unchanged bodies', async () => {
  const detail = '{"error":{"message":"Supported types are xhigh (default), medium, and low","type":"invalid_request_error"}}'

  const run = async (sessionIdForm) => {
    const requests = []
    const fetch = async (_url, init) => {
      requests.push(init)
      if (requests.length === 1) return errorResponse(400, detail)
      return sseResponse()
    }
    const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })
    const extra = sessionIdForm === 'present' ? { sessionId: SESSION_ID } : {}
    const chunks = await drain(adapter, chatOptions({ reasoningEffort: 'high', ...extra }))
    assert.equal(chunks.at(-1).type, 'finish')
    return requests
  }

  const plain = await run('absent')
  const hinted = await run('present')
  assert.equal(plain.length, 2)
  assert.equal(hinted.length, 2)
  assert.equal(hinted[0].headers['x-session-id'], SESSION_ID)
  assert.equal(hinted[1].headers['x-session-id'], SESSION_ID)
  assert.deepEqual(hinted[1].headers, hinted[0].headers)
  for (const [index, request] of hinted.entries()) {
    assert.equal('x-session-id' in plain[index].headers, false)
    assert.deepEqual(request.headers, {
      ...plain[index].headers,
      'x-session-id': SESSION_ID,
    })
    assert.equal(request.body, plain[index].body)
  }
  assert.equal(JSON.parse(hinted[0].body).reasoning_effort, 'high')
  assert.equal(JSON.parse(hinted[1].body).reasoning_effort, 'xhigh')
})

test('resolveModel: the background /models probe never sends x-session-id', async () => {
  const metaRequests = []
  const posts = []
  const fetch = async (url, init) => {
    if (String(url).endsWith('/models')) {
      metaRequests.push({ url, init })
      return {
        ok: true,
        json: async () => ({ data: [{ id: CONFIG.model, reasoning: { supported_efforts: ['medium'] } }] }),
      }
    }
    posts.push({ url, init })
    return sseResponse()
  }
  const adapter = new QwenLocalAdapter({ ...CONFIG, fetch })

  await adapter.resolveModel('affinity-test', CONFIG.model)
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(metaRequests.length, 1)
  const probe = metaRequests[0]
  assert.equal(probe.url, `${CONFIG.baseURL}/models`)
  assert.equal(probe.init.method, 'GET')
  assert.equal('x-session-id' in probe.init.headers, false)
  assert.deepEqual(probe.init.headers, baselineHeaders())

  const chunks = await drain(adapter, chatOptions({ sessionId: SESSION_ID }))
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(posts.length, 1)
  assert.equal(posts[0].init.headers['x-session-id'], SESSION_ID)
})
