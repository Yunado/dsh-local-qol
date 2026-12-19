/**
 * The browser half's contract: the settings.section registration, the inject
 * face's load/save against the settings Remote, and the conflict path.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as client from '../src/client.js'
import * as trigger from '../src/trigger.js'

/** Deep-merge plain patches like the host settings store (undefined values skipped). */
function mergePatch(base, patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return structuredClone(patch)
  if (base === null || typeof base !== 'object' || Array.isArray(base)) {
    return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined).map(([key, value]) => [key, structuredClone(value)]))
  }
  const out = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    out[key] = mergePatch(base[key], value)
  }
  return out
}

/** A fake client ctx with a settings Remote and a slots surface. */
function fakeCtx(overrides = {}) {
  const describeCalls = []
  const updateCalls = []
  const mutateCalls = []
  const rosterService = overrides.agentPresets === null
    ? undefined
    : (overrides.agentPresets ?? {
        list: async () => ({
          ok: true,
          value: { presets: [{ id: 'standard', isDefault: false }, { id: 'qwen38', isDefault: true }] },
        }),
      })
  const state = {
    namespaces: [{
      ns: 'qwen38',
      revision: 7,
      value: {
        dialect: 'ninfer',
        baseURL: 'http://localhost:8082/v1',
        model: 'qwen3.8-27b-nvfp4',
        displayName: 'Qwen3.8-27B',
        apiKey: '',
        contextWindow: 229376,
        maxTokens: 24576,
        thinkingBudgets: { low: 4096, medium: 8192, xhigh: 16384 },
        defaultEffort: 'medium',
        thinkingLevelMap: {},
        includeUsage: true,
        summarize: { images: 'strip', keepTurns: 5, toolChars: 2000 },
        compaction: { presetGenerated: true, defaultPreset: 'qwen38' },
        ...(overrides.profiles !== undefined ? { profiles: overrides.profiles } : {}),
      },
    }, {
      ns: 'agent-preset-registry',
      revision: 3,
      value: { default: 'standard', selectedDefault: undefined },
    }, ...(overrides.defaultModel ? [{ ns: 'agent-default-model', revision: 1, value: overrides.defaultModel }] : [])],
  }
  const ctx = {
    locale: { getSnapshot: () => ({ active: 'zh' }) },
    slots: {
      inject(_name, callback) { callback() },
      register(_options, _component) {},
    },
    get(name) {
      return name === 'remote.agentPresets' ? rosterService : undefined
    },
    remote: {
      settings: {
        describe: async () => { describeCalls.push(undefined); return { ok: true, value: { namespaces: state.namespaces.map((entry) => ({ ...entry, value: { ...entry.value } })) } } },
        update: async (ns, patch, revision) => {
          updateCalls.push({ ns, patch, revision })
          const index = state.namespaces.findIndex((entry) => entry.ns === ns)
          const target = state.namespaces[index]
          if (overrides.conflictNext && revision !== target.revision) {
            return { ok: false, error: { code: 'settings-conflict', message: 'stale revision' } }
          }
          state.namespaces[index] = { ...target, revision: target.revision + 1, value: mergePatch(target.value, patch) }
          return { ok: true, value: state.namespaces[index] }
        },
        mutate: async (ns, ops, revision) => {
          mutateCalls.push({ ns, ops, revision })
          const index = state.namespaces.findIndex((entry) => entry.ns === ns)
          const target = state.namespaces[index]
          if (overrides.conflictNext && revision !== target.revision) {
            return { ok: false, error: { code: 'settings-conflict', message: 'stale revision' } }
          }
          const next = structuredClone(target.value)
          for (const op of ops) {
            const path = [...op.path]
            if (op.op === 'unset') {
              let parent = next
              for (let i = 0; i < path.length - 1 && parent && typeof parent === 'object'; i++) parent = parent[path[i]]
              if (parent && typeof parent === 'object') delete parent[path[path.length - 1]]
            } else if (op.op === 'set') {
              let parent = next
              for (let i = 0; i < path.length - 1; i++) {
                if (parent[path[i]] === null || typeof parent[path[i]] !== 'object') parent[path[i]] = {}
                parent = parent[path[i]]
              }
              parent[path[path.length - 1]] = structuredClone(op.value)
            }
          }
          state.namespaces[index] = { ...target, revision: target.revision + 1, value: next }
          return { ok: true, value: state.namespaces[index] }
        },
      },
    },
  }
  return { ctx, describeCalls, updateCalls, mutateCalls, state, registrations: { list: [] } }
}

test('client contract: named exports for the function-plugin loader', () => {
  assert.equal(client.name, 'local-qol')
  assert.deepEqual(client.inject, ['slots', 'locale', 'remote', 'remote.settings'])
  assert.equal(typeof client.apply, 'function')
})

test('client: registers one settings.section page with a localized label', () => {
  const { ctx } = fakeCtx()
  const options = []
  const components = []
  ctx.slots.inject = (name, callback) => {
    assert.equal(name, 'settings.section')
    callback()
  }
  ctx.slots.register = (option, component) => { options.push(option); components.push(component) }
  client.apply(ctx)
  assert.equal(options.length, 1)
  assert.equal(options[0].id, 'local-qol')
  assert.equal(options[0].label(), '本地模型')
  assert.equal(typeof components[0], 'function')
  // The inject face carries the locale hooks and the data callbacks.
  const face = options[0].inject()
  assert.equal(face.hooks.locale, ctx.locale)
  assert.equal(typeof face.load, 'function')
  assert.equal(typeof face.save, 'function')
  assert.equal(typeof face.remove, 'function')
})

test('draftNumberError: the trim knobs accept 0 (their documented off mode), geometry and budgets stay positive (issue #4)', () => {
  const line = { contextWindow: '131072', maxTokens: '16384', low: '2048', medium: '4096', high: '6144', xhigh: '8192', max: '8192', defaultThinkingBudget: '8192', keepTurns: '5', toolChars: '2000' }
  const draft = { contextWindow: '131072', maxTokens: '16384', low: '2048', medium: '4096', high: '6144', xhigh: '8192', max: '8192', defaultBudget: '8192', keepTurns: '5', toolChars: '2000', lines: { llamacpp: { ...line } } }
  assert.equal(client.draftNumberError(draft), null)
  // Zero is a valid mode for both knobs (toolChars 0 = no cap, keepTurns 0 =
  // strip all reasoning): the backend implements both, the tab must not block.
  assert.equal(client.draftNumberError({ ...draft, toolChars: '0' }), null)
  assert.equal(client.draftNumberError({ ...draft, keepTurns: '0', toolChars: '0' }), null)
  // The positive fields keep their gate; the knobs get their own message.
  assert.equal(client.draftNumberError({ ...draft, contextWindow: '0' }), 'invalidNumber')
  assert.equal(client.draftNumberError({ ...draft, maxTokens: '' }), 'invalidNumber')
  assert.equal(client.draftNumberError({ ...draft, toolChars: '' }), 'invalidTrim')
})

test('client: the inject face loads the namespace view and writes with the held revision', async () => {
  const { ctx, updateCalls } = fakeCtx()
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  assert.equal(loaded.ok, true)
  assert.equal(loaded.value.ns, 'qwen38')
  assert.equal(loaded.value.revision, 7)

  const saved = await captured.save(loaded.value, { model: 'new-alias' })
  assert.equal(saved.ok, true)
  assert.equal(saved.value.revision, 8)
  assert.equal(updateCalls[0].ns, 'qwen38')
  assert.equal(updateCalls[0].revision, 7)
  assert.equal(updateCalls[0].patch.model, 'new-alias')
})

test('client: load reads the optional agentPresets roster without hard-injecting it', async () => {
  const { ctx } = fakeCtx()
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  assert.equal(loaded.ok, true)
  assert.deepEqual(loaded.agentPresets, {
    hasLocalPreset: true,
    localIsDefault: true,
    defaultPreset: 'qwen38',
  })
  // The optional roster must not become a required load-time dependency.
  assert.deepEqual(client.inject, ['slots', 'locale', 'remote', 'remote.settings'])
})

test('client: load marks Local mode available but not default when another preset is selected', async () => {
  const { ctx } = fakeCtx({
    agentPresets: {
      list: async () => ({
        ok: true,
        value: { presets: [{ id: 'qwen38', isDefault: false }, { id: 'standard', isDefault: true }] },
      }),
    },
  })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  assert.deepEqual(loaded.agentPresets, {
    hasLocalPreset: true,
    localIsDefault: false,
    defaultPreset: 'standard',
  })
})

test('client: an absent or failing preset roster keeps the status neutral', async () => {
  for (const overrides of [
    { agentPresets: null },
    { agentPresets: { list: async () => { throw new Error('roster offline') } } },
    { agentPresets: { list: async () => ({ ok: false, error: { message: 'forbidden' } }) } },
  ]) {
    const { ctx } = fakeCtx(overrides)
    let captured = null
    ctx.slots.register = (option) => { captured = option.inject() }
    client.apply(ctx)
    const loaded = await captured.load()
    assert.equal(loaded.ok, true)
    assert.equal(loaded.agentPresets, null)
  }
})

test('preset status helpers: done when Local mode is default, warning for another default or missing, neutral when unreadable', () => {
  const copy = {
    localPresetActive: 'active',
    localPresetOther: 'other {default} and again {default}',
    localPresetUnknown: 'unknown',
    localPresetMissing: 'missing',
  }
  const active = { hasLocalPreset: true, localIsDefault: true, defaultPreset: 'qwen38' }
  const other = { hasLocalPreset: true, localIsDefault: false, defaultPreset: 'standard' }
  const missing = { hasLocalPreset: false, localIsDefault: false, defaultPreset: 'standard' }
  assert.equal(client.localPresetStatusState(active), 'done')
  assert.equal(client.localPresetStatusCopy(active, copy), 'active')
  assert.equal(client.localPresetStatusState(other), 'warning')
  assert.equal(client.localPresetStatusCopy(other, copy), 'other standard and again standard')
  assert.equal(client.localPresetStatusState(missing), 'warning')
  assert.equal(client.localPresetStatusCopy(missing, copy), 'missing')
  assert.equal(client.localPresetStatusState(null), 'idle')
  assert.equal(client.localPresetStatusCopy(null, copy), 'unknown')
  assert.equal(client.localPresetStatusState({ hasLocalPreset: true, localIsDefault: false, defaultPreset: null }), 'idle')
  assert.equal(client.localPresetStatusCopy({ hasLocalPreset: true, localIsDefault: false, defaultPreset: null }, copy), 'unknown')
})

test('client: a stale-revision write answers a conflict the caller can re-load', async () => {
  const { ctx, state } = fakeCtx({ conflictNext: true })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  // An external editor moves the namespace past the held revision.
  state.namespaces[0].revision = 9
  const saved = await captured.save(loaded.value, { model: 'stale-write' })
  assert.equal(saved.ok, false)
  assert.equal(saved.code, 'settings-conflict')
  const fresh = await captured.load()
  assert.equal(fresh.value.revision, 9)
})

test('client: saving a line change repoints the official default-model row when it rides this provider', async () => {
  const { ctx, updateCalls, state } = fakeCtx({ defaultModel: { provider: 'qwen38', model: 'qwen3.8-27b', reasoningEffort: 'medium' } })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  const saved = await captured.save(loaded.value, { model: 'Qwen3.8-Flash-Next' })
  assert.equal(saved.ok, true)
  assert.equal(updateCalls.length, 2)
  assert.equal(updateCalls[1].ns, 'agent-default-model')
  assert.deepEqual(updateCalls[1].patch, { model: 'Qwen3.8-Flash-Next' })
  assert.equal(updateCalls[1].revision, 1)
  assert.equal(state.namespaces[2].value.model, 'Qwen3.8-Flash-Next')
  // Effort and provider ride untouched.
  assert.equal(state.namespaces[2].value.reasoningEffort, 'medium')
  assert.equal(state.namespaces[2].value.provider, 'qwen38')
})

test('client: the default-model sync never touches another provider pick or repeats an equal model', async () => {
  const { ctx, updateCalls } = fakeCtx({ defaultModel: { provider: 'deepseek', model: 'deepseek-v4-pro' } })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  await captured.save(loaded.value, { model: 'Qwen3.8-Flash-Next' })
  assert.equal(updateCalls.length, 1)
  assert.equal(updateCalls[0].ns, 'qwen38')
})

test('client: an already-matching default-model row is not rewritten (no-op write discipline)', async () => {
  const { ctx, updateCalls } = fakeCtx({ defaultModel: { provider: 'qwen38', model: 'Qwen3.8-Flash-Next' } })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  await captured.save(loaded.value, { model: 'Qwen3.8-Flash-Next' })
  assert.equal(updateCalls.length, 1)
  assert.equal(updateCalls[0].ns, 'qwen38')
})

test('toDraft: one unified form reads the top level with numeric starter defaults', () => {
  const draft = client.toDraft({ dialect: 'ninfer', baseURL: 'http://localhost:8082/v1', model: 'qwen3.8-27b-nvfp4' })
  for (const text of [draft.contextWindow, draft.maxTokens, draft.low, draft.medium, draft.xhigh, draft.defaultBudget, draft.keepTurns, draft.toolChars]) {
    assert.match(text, /^\d+$/)
  }
  assert.equal(draft.baseURL, 'http://localhost:8082/v1')
  assert.equal(draft.model, 'qwen3.8-27b-nvfp4')
  assert.equal(draft.apiKey, '')
  assert.equal(draft.lines, undefined)
})

test('toDraft: a saved legacy trigger percent converts to its old effective manual token count', () => {
  const draft = client.toDraft({ dialect: 'llamacpp', compactThresholdPct: 90 })
  assert.equal(draft.triggerAuto, false)
  assert.equal(draft.triggerTokens, '90112')
  assert.equal(trigger.legacyCompactTriggerTokens(131072, 32768, 90), 90112)
})

test('toDraft: explicit auto wins; manual tokens win over legacy percent; defaults are auto', () => {
  const fresh = client.toDraft({ dialect: 'llamacpp' })
  assert.equal(fresh.triggerAuto, true)
  assert.equal(fresh.triggerTokens, '90112')
  const explicitAuto = client.toDraft({
    dialect: 'llamacpp', contextWindow: 131072, maxTokens: 32768,
    compactThresholdPct: 85, compactTriggerAuto: true, compactTriggerTokens: 50000,
  })
  assert.equal(explicitAuto.triggerAuto, true)
  assert.equal(explicitAuto.triggerTokens, '90112')
  const manual = client.toDraft({
    dialect: 'llamacpp', contextWindow: 131072, maxTokens: 32768,
    compactThresholdPct: 85, compactTriggerTokens: 50000,
  })
  assert.equal(manual.triggerAuto, false)
  assert.equal(manual.triggerTokens, '50000')
})

test('toDraft: legacy per-line blocks are ignored; the top level is the single server form', () => {
  const value = {
    dialect: 'llamacpp', baseURL: 'http://localhost:8080/v1', model: 'Huihui', displayName: 'L',
    contextWindow: 131072, maxTokens: 20480, thinkingBudgets: { low: 2048, medium: 4096, xhigh: 8192 },
    defaultThinkingBudget: 32768, summarize: { images: 'strip', keepTurns: 5, toolChars: 2000 },
    lines: { ninfer: { baseURL: 'http://localhost:8082/v1', model: 'old' } },
  }
  const draft = client.toDraft(value)
  assert.equal(draft.dialect, 'llamacpp')
  assert.equal(draft.baseURL, 'http://localhost:8080/v1')
  assert.equal(draft.model, 'Huihui')
  assert.equal(draft.displayName, undefined)
  assert.equal(draft.contextWindow, '131072')
  assert.equal(draft.maxTokens, '20480')
  assert.equal(draft.low, '2048')
  assert.equal(draft.medium, '4096')
  // Legacy top-only budgets: the old top xhigh expands onto the new high/max.
  assert.equal(draft.high, '8192')
  assert.equal(draft.xhigh, '8192')
  assert.equal(draft.max, '8192')
  assert.equal(draft.defaultBudget, '32768')
  assert.equal(draft.images, 'strip')
  assert.equal(draft.keepTurns, '5')
  assert.equal(draft.toolChars, '2000')
  assert.equal(draft.lines, undefined)
})

test('toDraft: a stored top-level apiKey surfaces on the draft; absent keys stay empty', () => {
  const keyed = client.toDraft({ dialect: 'ninfer', apiKey: 'sk-stored' })
  assert.equal(keyed.apiKey, 'sk-stored')
  const keyless = client.toDraft({ dialect: 'ninfer' })
  assert.equal(keyless.apiKey, '')
})

test('toDraft: tabbyapi and omlx forms lift their own top-level values and effort map', () => {
  for (const [dialect, model, window, cap, map] of [
    ['tabbyapi', 'Qwen3.8-Flash-Next-4.05bpw', 262144, 57344, { low: 'low', xhigh: 'high' }],
    ['omlx', 'Qwen3.8-27B-MLX-8bit', 64000, 16384, {}],
  ]) {
    const draft = client.toDraft({ dialect, baseURL: 'http://localhost:9999/v1', model, contextWindow: window, maxTokens: cap, thinkingLevelMap: map })
    assert.equal(draft.dialect, dialect)
    assert.equal(draft.model, model)
    assert.equal(draft.contextWindow, String(window))
    assert.equal(draft.maxTokens, String(cap))
    assert.deepEqual(draft.effortMap, {
      // Identity overrides (low -> low) are shown blank; only changed tiers fill the UI.
      low: map.low === 'low' ? '' : (map.low ?? ''), medium: '', high: '',
      xhigh: map.xhigh ?? '', max: map.max ?? map.xhigh ?? '',
    })
  }
})
test('compactionWallGuardTokens mirrors the backend linear guard', () => {
  // The guard is a quarter of the cap; a bigger cap earns a bigger guard.
  assert.equal(client.compactionWallGuardTokens(262144, 40960), 10240)
  assert.equal(client.compactionWallGuardTokens(262144, 104857), 26214)
  // Narrow line: a quarter of the remaining budget caps the guard.
  assert.equal(client.compactionWallGuardTokens(40000, 20000), 5000)
  assert.equal(client.compactionWallGuardTokens(65536, 57344), 2048)
  // Tiny caps keep the 1024 floor.
  assert.equal(client.compactionWallGuardTokens(262144, 2048), 1024)
  // Degenerate geometry falls back to the legacy floor.
  assert.equal(client.compactionWallGuardTokens(0, 0), 10000)
  assert.equal(client.compactionWallGuardTokens(20000, 20000), 10000)
})

test('auto compaction trigger scales 50k..1M with reserve 15%, capped 16k floor and output+guard reserve', () => {
  // 50k with a proportional 12.5k cap and scaled small-window reserve floor.
  assert.deepEqual(trigger.autoCompactTriggerTokens(50000, 12500), {
    guardTokens: 3125, reserveTokens: 15625,
    reserveShareTokens: 7500, reserveFloorTokens: 12500,
    safeMaxTokens: 34375, triggerTokens: 34375,
  })
  // 50k with an oversized 32,768 cap still computes exactly, fires early (25.85%), and turns the yellow warning on.
  const tight = trigger.autoCompactTriggerTokens(50000, 32768)
  assert.equal(tight.guardTokens, 4308)
  assert.equal(tight.reserveTokens, 37076)
  assert.equal(tight.triggerTokens, 12924)
  assert.equal(trigger.triggerIsEarly(tight.triggerTokens, 50000), true)
  // Factory default 128k / 32k: the cap+guard reserve dominates at 68.75%.
  const factory = trigger.autoCompactTriggerTokens(131072, 32768)
  assert.equal(factory.triggerTokens, 90112)
  assert.equal(factory.safeMaxTokens, 90112)
  assert.equal(trigger.triggerPercentText(factory.triggerTokens, 131072), '68.8')
  // Larger windows let the 15% reserve dominate at 84-85% where the cap is small.
  assert.equal(trigger.autoCompactTriggerTokens(262144, 32768).triggerTokens, 221184)
  assert.equal(trigger.autoCompactTriggerTokens(524288, 32768).triggerTokens, 445644)
  assert.equal(trigger.autoCompactTriggerTokens(1048576, 32768).triggerTokens, 891289)
  // A big 1M output cap adds to the guard but stays under the 15% reserve.
  assert.equal(trigger.autoCompactTriggerTokens(1048576, 125829).triggerTokens, 891289)
  // Arbitrary settings stay computed: moderate fill, tiny positive room (yellow), impossible room (negative).
  const moderate = trigger.autoCompactTriggerTokens(40000, 20000)
  assert.equal(moderate.reserveTokens, 25000)
  assert.equal(moderate.triggerTokens, 15000)
  assert.equal(trigger.triggerPercentText(15000, 40000), '37.5')
  assert.equal(trigger.triggerIsEarly(15000, 40000), true)
  const tinyRoom = trigger.autoCompactTriggerTokens(50000, 48900)
  assert.equal(tinyRoom.triggerTokens, 76)
  assert.equal(tinyRoom.safeMaxTokens, 76)
  const impossible = trigger.autoCompactTriggerTokens(40000, 39000)
  assert.equal(impossible.triggerTokens, -24)
  assert.equal(impossible.safeMaxTokens, -24)
  // Legacy pct 80 on the profile geometry converts to the old effective token (not a new behavior).
  assert.equal(trigger.legacyCompactTriggerTokens(262144, 41943, 80), 209715)
})

test('compaction trigger status is compact and human-readable', () => {
  assert.equal(trigger.compactTokenStatus(891289, 1048576), '85% · ~891.3K / 1M')
  assert.equal(trigger.compactTokenStatus(90112, 131072), '68.8% · ~90.1K / 131K')
  assert.equal(trigger.compactTokenStatus(12924, 50000), '25.8% · ~12.9K / 50K')
  assert.equal(trigger.compactTokenStatus(76, 50000), '0.2% · ~76 / 50K')
  // >=1M triggers and windows switch from K to M on both sides.
  assert.equal(trigger.compactTokenStatus(1782579, 2097152), '85% · ~1.8M / 2.1M')
  assert.equal(trigger.compactTokenStatus(NaN, 50000), '')
  assert.equal(trigger.compactTokenStatus(100, 0), '')
})

test('findBudgetCapViolation: names the first budget crowding the answer under the 8192 reserve', () => {
  const pairs = (v) => [
    { term: 'low', text: v.low },
    { term: 'medium', text: v.medium },
    { term: 'xhigh', text: v.xhigh },
    { term: 'defaultThinkingBudget', text: v.defaultBudget },
  ]
  // The production geometry passes by 983; the equality edge passes.
  assert.equal(client.findBudgetCapViolation('41943', pairs({ low: '8192', medium: '16384', xhigh: '32768', defaultBudget: '32768' })), null)
  assert.equal(client.findBudgetCapViolation('24576', pairs({ low: '4096', medium: '8192', xhigh: '16384', defaultBudget: '16384' })), null)
  // The NInfer incident shape: the violation carries the field and numbers
  // for the named refusal (16384 under 20971 leaves a 4587 answer).
  assert.deepEqual(client.findBudgetCapViolation('20971', pairs({ low: '4096', medium: '8192', xhigh: '16384', defaultBudget: '16384' })),
    { term: 'xhigh', budget: 16384, cap: 20971, room: 4587 })
  // Check order: the first offending budget wins; the default is last.
  assert.equal(client.findBudgetCapViolation('10000', pairs({ low: '9999', medium: '16384', xhigh: '16384', defaultBudget: '20000' })).term, 'low')
  // Empty inputs are the number guard's business, skipped here; a broken cap
  // cannot be judged.
  assert.equal(client.findBudgetCapViolation('10000', pairs({ low: '', medium: '', xhigh: '', defaultBudget: '' })), null)
  assert.equal(client.findBudgetCapViolation('', pairs({ xhigh: '16384' })), null)
})

test('toSavePatch: writes the flat form and clears the legacy line selector', () => {
  const draft = client.toDraft({
    dialect: 'llamacpp', line: 'ninfer', baseURL: 'http://127.0.0.1:8080/v1', model: 'DeepSeek-V4.1-Flash',
    contextWindow: 131072, maxTokens: 32768,
    thinkingBudgets: { low: 2048, medium: 4096, high: 8192, xhigh: 16384, max: 16384 },
    defaultThinkingBudget: 16384, defaultEffort: 'medium', thinkingLevelMap: { medium: 'high' },
  })
  const patch = client.toSavePatch(draft)
  // A legacy selector would make resolveConfig read lines[line] over the top
  // level and hide every edit this page just made; the save clears it.
  assert.equal(patch.line, '')
  assert.equal(patch.dialect, 'llamacpp')
  assert.equal(patch.baseURL, 'http://127.0.0.1:8080/v1')
  assert.equal(patch.model, 'DeepSeek-V4.1-Flash')
  assert.equal(patch.displayName, '')
  assert.equal(patch.contextWindow, 131072)
  assert.equal(patch.maxTokens, 32768)
  assert.deepEqual(patch.thinkingBudgets, { low: 2048, medium: 4096, high: 8192, xhigh: 16384, max: 16384 })
  assert.equal(patch.defaultThinkingBudget, 16384)
  assert.equal(patch.defaultEffort, 'medium')
  assert.deepEqual(patch.thinkingLevelMap, { low: '', medium: 'high', high: '', xhigh: '', max: '' })
  assert.equal(patch.compactTriggerAuto, true)
  assert.equal(patch.compactTriggerTokens, 0)
  assert.equal('compactThresholdPct' in patch, false)
  assert.deepEqual(patch.summarize, { images: 'keep', keepTurns: 5, toolChars: 2000 })
})

test('effort map helpers: model-based suggestion and sparse persistence', () => {
  assert.deepEqual(client.suggestedEffortMap('DeepSeek-V4.1-Flash'), { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' })
  assert.deepEqual(client.suggestedEffortMap('Qwen4-35B-A3B'), { low: 'low', medium: 'high', high: 'high', xhigh: 'xhigh', max: 'xhigh' })
  assert.deepEqual(client.suggestedEffortMap('MiniMax-M3.1-Flash'), { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' })
  assert.deepEqual(client.suggestedEffortMap('Qwen3.8-27B'), { low: 'low', medium: 'medium', high: 'xhigh', xhigh: 'xhigh', max: 'xhigh' })
  assert.deepEqual(client.suggestedEffortMap('GLM-5.4'), { low: 'low', medium: 'high', high: 'high', xhigh: 'max', max: 'max' })
  assert.deepEqual(client.effortMapObject({ low: 'low', medium: '', high: '', xhigh: 'max', max: 'max' }), { low: 'low', xhigh: 'max', max: 'max' })
})
test('toDraft: defaultEffort rides the draft and absent falls back to medium', () => {
  assert.equal(client.toDraft({ dialect: 'llamacpp' }).defaultEffort, 'medium')
  assert.equal(client.toDraft({ dialect: 'llamacpp', defaultEffort: 'max' }).defaultEffort, 'max')
  assert.equal(client.toDraft({ dialect: 'llamacpp', defaultEffort: 'off' }).defaultEffort, 'off')
})
test('toDraft: fresh defaults are 2048/4096/8192/16384 budgets with a 32768 output cap', () => {
  const draft = client.toDraft({ dialect: 'llamacpp' })
  assert.equal(draft.maxTokens, '32768')
  assert.equal(draft.low, '2048')
  assert.equal(draft.medium, '4096')
  assert.equal(draft.high, '8192')
  assert.equal(draft.max, '16384')
  assert.equal(draft.defaultBudget, '16384')
})
test('toDraft: defaults to budget cap on and manual effort mapping off (all tiers automatic)', () => {
  const draft = client.toDraft({ dialect: 'llamacpp' })
  assert.equal(draft.effortControl, true)
  assert.deepEqual(draft.effortMap, { low: '', medium: '', high: '', xhigh: '', max: '' })
  assert.equal(client.toDraft({ dialect: 'llamacpp', effortControl: false }).effortControl, false)
})

test('toProfileRecord: writes a full named-profile block under the caller-held id, without top-level line routing', () => {
  const draft = client.toDraft({
    displayName: 'Q27B fast', baseURL: 'http://127.0.0.1:8080/v1', model: 'qwen-wire',
    dialect: 'llamacpp', effortField: 'top', budgetField: 'reasoning_budget_tokens',
    contextWindow: 262144, maxTokens: 41943,
    thinkingBudgets: { low: 8192, medium: 16384, high: 32768, xhigh: 32768, max: 32768 },
    thinkingLevelMap: { medium: 'high' }, compactThresholdPct: 80,
  })
  const record = client.toProfileRecord(draft)
  assert.equal(record.line, undefined)
  // The card/selector name is the model id; the hidden legacy displayName is cleared.
  assert.equal(record.displayName, '')
  assert.equal(record.model, 'qwen-wire')
  assert.equal(record.baseURL, 'http://127.0.0.1:8080/v1')
  assert.equal(record.contextWindow, 262144)
  assert.equal(record.maxTokens, 41943)
  assert.equal(record.compactTriggerAuto, false)
  assert.equal(record.compactTriggerTokens, 209715)
  assert.equal('compactThresholdPct' in record, false)
  assert.deepEqual(record.thinkingLevelMap, { low: '', medium: 'high', high: '', xhigh: '', max: '' })
  assert.equal('profiles' in record, false)
})

test('newProfileDraft: starter defaults with blank identity, budget cap on, mapping automatic', () => {
  const draft = client.newProfileDraft()
  assert.equal(draft.displayName, undefined)
  assert.equal(draft.baseURL, '')
  assert.equal(draft.model, '')
  assert.equal(draft.apiKey, '')
  assert.equal(draft.dialect, 'llamacpp')
  assert.equal(draft.effortField, 'top')
  assert.equal(draft.budgetField, 'reasoning_budget_tokens')
  assert.equal(draft.effortControl, true)
  assert.deepEqual(draft.effortMap, { low: '', medium: '', high: '', xhigh: '', max: '' })
  assert.equal(draft.contextWindow, '131072')
  assert.equal(draft.maxTokens, '32768')
  assert.equal(draft.low, '2048')
  assert.equal(draft.medium, '4096')
  assert.equal(draft.high, '8192')
  assert.equal(draft.max, '16384')
  assert.equal(draft.triggerAuto, true)
  assert.equal(draft.triggerTokens, '90112')
})

test('baseURLMissingV1: warns on non-empty URL paths not ending in /v1 without blocking custom paths', () => {
  assert.equal(client.baseURLMissingV1(''), false)
  assert.equal(client.baseURLMissingV1('   '), false)
  assert.equal(client.baseURLMissingV1('http://127.0.0.1:8080/v1'), false)
  assert.equal(client.baseURLMissingV1('http://127.0.0.1:8080/v1/'), false)
  assert.equal(client.baseURLMissingV1('https://host.example/openai/v1?token=x'), false)
  assert.equal(client.baseURLMissingV1('https://host.example/openai/v1#frag'), false)
  assert.equal(client.baseURLMissingV1('http://127.0.0.1:8080'), true)
  assert.equal(client.baseURLMissingV1('http://127.0.0.1:8080/v2'), true)
  assert.equal(client.baseURLMissingV1('http://127.0.0.1:8080/v1/chat/completions'), true)
})

test('client inject: saving a custom profile writes profiles.<id> and never rewrites the default-model row', async () => {
  const { ctx, updateCalls, state } = fakeCtx({
    defaultModel: { provider: 'qwen38', model: 'DeepSeek-V4.1-Flash', reasoningEffort: 'medium' },
  })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  const saved = await captured.save(loaded.value, {
    profiles: { 'local-fast': { displayName: 'Fast', baseURL: 'http://fast/v1', model: 'wire-q' } },
  })
  assert.equal(saved.ok, true)
  assert.equal(updateCalls.length, 1)
  assert.equal(updateCalls[0].ns, 'qwen38')
  assert.equal(state.namespaces[0].value.profiles['local-fast'].displayName, 'Fast')
  // The session default row stays untouched for a profile-only save.
  assert.deepEqual(state.namespaces[2].value, { provider: 'qwen38', model: 'DeepSeek-V4.1-Flash', reasoningEffort: 'medium' })
})

test('client inject: removing a profile unsets profiles.<id> through a path op at the held revision', async () => {
  const { ctx, mutateCalls, state } = fakeCtx({
    profiles: {
      'local-fast': { displayName: 'Fast', model: 'wire-q' },
      'local-big': { displayName: 'Big', model: 'wire-big' },
    },
  })
  let captured = null
  ctx.slots.register = (option) => { captured = option.inject() }
  client.apply(ctx)
  const loaded = await captured.load()
  const removed = await captured.remove(loaded.value, 'local-fast')
  assert.equal(removed.ok, true)
  assert.equal(mutateCalls.length, 1)
  assert.equal(mutateCalls[0].ns, 'qwen38')
  assert.equal(mutateCalls[0].revision, 7)
  assert.deepEqual(mutateCalls[0].ops, [{ op: 'unset', path: ['profiles', 'local-fast'] }])
  assert.equal('local-fast' in state.namespaces[0].value.profiles, false)
  assert.equal(state.namespaces[0].value.profiles['local-big'].displayName, 'Big')
})

test('draftNumberError: reviewer output cap is optional, accepts 0 as off, and rejects malformed values', () => {
  const draft = client.toDraft({ dialect: 'llamacpp' })
  assert.equal(client.draftNumberError(draft), null)
  assert.equal(client.draftNumberError({ ...draft, reviewMaxTokens: '' }), null)
  assert.equal(client.draftNumberError({ ...draft, reviewMaxTokens: '0' }), null)
  assert.equal(client.draftNumberError({ ...draft, reviewMaxTokens: '4096' }), null)
  assert.equal(client.draftNumberError({ ...draft, reviewEnabled: true, reviewMaxTokens: '4096' }), null)
  assert.equal(client.draftNumberError({ ...draft, reviewEnabled: true, reviewMaxTokens: '0', reviewEffort: 'off' }), null)
  assert.equal(client.draftNumberError({ ...draft, reviewEnabled: true, reviewMaxTokens: '', reviewEffort: 'inherit' }), 'invalidReviewSetup')
  assert.equal(client.draftNumberError({ ...draft, reviewEnabled: true, reviewMaxTokens: '0', reviewEffort: 'inherit' }), 'invalidReviewSetup')
  for (const bad of ['-1', '4.5', 'abc', '4e3', '9007199254740992']) {
    assert.equal(client.draftNumberError({ ...draft, reviewMaxTokens: bad }), 'invalidReviewMax', bad)
  }
})

test('toDraft/toSavePatch: reviewer settings default off/inherit and round-trip explicit opt-in values', () => {
  assert.deepEqual([...client.REVIEW_EFFORTS], ['inherit', 'off', 'low', 'medium', 'high', 'max'])
  const defaults = client.toDraft({ dialect: 'llamacpp' })
  assert.equal(defaults.reviewEnabled, false)
  assert.equal(defaults.reviewMaxTokens, '')
  assert.equal(defaults.reviewEffort, 'inherit')
  const defaultPatch = client.toSavePatch(defaults)
  assert.equal(defaultPatch.reviewMaxTokens, 0)
  assert.equal(defaultPatch.reviewEffort, 'inherit')
  assert.equal(client.toProfileRecord(defaults).reviewMaxTokens, 0)
  assert.equal(client.toProfileRecord(defaults).reviewEffort, 'inherit')
  assert.equal(client.newProfileDraft().reviewMaxTokens, '')
  assert.equal(client.newProfileDraft().reviewEffort, 'inherit')
  assert.equal(client.newProfileDraft().reviewEnabled, false)

  for (const effort of ['inherit', 'off', 'low', 'medium', 'high', 'max']) {
    const draft = client.toDraft({ dialect: 'llamacpp', reviewMaxTokens: 4096, reviewEffort: effort })
    assert.equal(draft.reviewEnabled, true)
    assert.equal(draft.reviewMaxTokens, '4096')
    assert.equal(draft.reviewEffort, effort)
    const patch = client.toSavePatch(draft)
    assert.equal(patch.reviewMaxTokens, 4096)
    assert.equal(patch.reviewEffort, effort)
  }
  const zero = client.toSavePatch(client.toDraft({ dialect: 'llamacpp', reviewMaxTokens: 0, reviewEffort: 'bogus' }))
  assert.equal(zero.reviewMaxTokens, 0)
  assert.equal(zero.reviewEffort, 'inherit')
  assert.equal(client.toSavePatch({ ...defaults, reviewMaxTokens: '0' }).reviewMaxTokens, 0)
  assert.equal(client.toSavePatch({ ...defaults, reviewEnabled: true, reviewMaxTokens: '04096' }).reviewMaxTokens, 4096)
  // With the switch off, stale values in the hidden controls can never reach the wire on save.
  const offPatch = client.toSavePatch({ ...defaults, reviewEnabled: false, reviewMaxTokens: '4096', reviewEffort: 'off' })
  assert.equal(offPatch.reviewMaxTokens, 0)
  assert.equal(offPatch.reviewEffort, 'inherit')
})

test('reviewControlsActive: detects actual reviewer override values independently of the switch draft flag', () => {
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '', reviewEffort: 'inherit' }), false)
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '0', reviewEffort: 'inherit' }), false)
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '000', reviewEffort: 'inherit' }), false)
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '4096', reviewEffort: 'inherit' }), true)
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '', reviewEffort: 'off' }), true)
  assert.equal(client.reviewControlsActive({ reviewMaxTokens: '0', reviewEffort: 'low' }), true)
  assert.equal(client.reviewControlsActive({}), false)
})

test('reviewTogglePatch: switch starts at 4096, preserves existing choices, and clears overrides when turned off', () => {
  const defaults = client.toDraft({ dialect: 'llamacpp' })
  assert.deepEqual(client.reviewTogglePatch(defaults, true), { reviewEnabled: true, reviewMaxTokens: '4096' })
  assert.equal(defaults.reviewMaxTokens, '')
  assert.deepEqual(client.reviewTogglePatch({ ...defaults, reviewMaxTokens: '0', reviewEffort: 'off' }, true), { reviewEnabled: true, reviewMaxTokens: '4096' })
  assert.deepEqual(client.reviewTogglePatch({ ...defaults, reviewMaxTokens: '2048', reviewEffort: 'low' }, true), { reviewEnabled: true })
  assert.deepEqual(client.reviewTogglePatch({ ...defaults, reviewMaxTokens: '4096', reviewEffort: 'off' }, false), {
    reviewEnabled: false, reviewMaxTokens: '', reviewEffort: 'inherit',
  })
})
