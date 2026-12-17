/**
 * The v0.4.1 preset-id normalizer: packed v3/v4 session logs map legacy
 * `qwen38-qol` and interim `local` ids to the canonical `qwen38` preset id,
 * back up first, preserve every other row, keep the DSH first-frame header
 * invariant and trailing newline, and leave canonical-qwen38 files untouched.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { constants, zstdCompressSync, zstdDecompressSync } from 'node:zlib'

const SCRIPT = fileURLToPath(new URL('../scripts/migrate-session-preset.mjs', import.meta.url))

function run(sessionDir, backupDir, home) {
  return execFileSync(process.execPath, [SCRIPT, sessionDir, backupDir], {
    env: { ...process.env, DSH_HOME: home },
    encoding: 'utf8',
  })
}

function pack(text) {
  return zstdCompressSync(Buffer.from(text, 'utf8'), { params: { [constants.ZSTD_c_checksumFlag]: 1 } })
}

/** DSH physical invariant: first frame is exactly the header line; events follow. */
function packFrames(lines) {
  const all = `${lines.join('\n')}\n`
  const newline = all.indexOf('\n')
  return Buffer.concat([pack(all.slice(0, newline + 1)), pack(all.slice(newline + 1))])
}

function unpack(file) {
  const buffer = readFileSync(file)
  return zstdDecompressSync(buffer).toString('utf8')
}

test('migrate-session-preset: normalizes legacy ids in v3/v4 logs, backs up, keeps unrelated fields', () => {
  const root = mkdtempSync(join(tmpdir(), 'qol-preset-migrate-'))
  try {
    const sessions = join(root, 'sessions')
    const backups = join(root, 'backups')
    const v4Dir = join(sessions, 'ws', 'sess-1')
    const v3Dir = join(sessions, 'ws', 'sess-3')
    mkdirSync(v4Dir, { recursive: true })
    mkdirSync(v3Dir, { recursive: true })
    const v4File = join(v4Dir, 'session.v4.jsonl.zstd')
    const v3File = join(v3Dir, 'session.v3.jsonl.zstd')
    const originalLines4 = [
      JSON.stringify({ type: 'session', id: 'sess-1', agentPreset: 'qwen38-qol', provider: 'qwen38', createdAt: 1 }),
      JSON.stringify({ type: 'turn/start', data: { model: 'local-model' } }),
      JSON.stringify({ type: 'agent-preset/selected', data: { agentPreset: 'qwen38-qol' } }),
      JSON.stringify({ type: 'event', event: { type: 'agent-preset/selected', data: { agentPreset: 'qwen38-qol' } } }),
    ]
    const original4 = packFrames(originalLines4)
    writeFileSync(v4File, original4)
    const original3 = packFrames([
      JSON.stringify({ type: 'session', version: 3, id: 'sess-3', agentPreset: 'local', createdAt: 2 }),
    ])
    writeFileSync(v3File, original3)

    const first = run(sessions, backups, root)
    assert.match(first, /migrated files=2 unchanged=0 headers=2 selected-events=2/)
    assert.match(first, /backup: /)

    const rewritten = unpack(v4File)
    assert.ok(rewritten.endsWith('\n'))
    assert.ok(!rewritten.endsWith('\n\n'))
    const lines = rewritten.trim().split('\n').map((line) => JSON.parse(line))
    assert.equal(lines.length, 4)
    assert.equal(lines[0].agentPreset, 'qwen38')
    // Only preset ids move; provider ids and recorded payloads stay untouched.
    assert.equal(lines[0].provider, 'qwen38')
    assert.equal(lines[0].id, 'sess-1')
    assert.deepEqual(lines[1], { type: 'turn/start', data: { model: 'local-model' } })
    assert.equal(lines[2].data.agentPreset, 'qwen38')
    assert.equal(lines[3].event.data.agentPreset, 'qwen38')
    assert.ok(!rewritten.includes('"qwen38-qol"'))

    const v3Text = unpack(v3File)
    assert.equal(JSON.parse(v3Text.trim()).agentPreset, 'qwen38')
    assert.ok(!v3Text.includes('"local"'))

    // The original bytes were copied outside the sessions tree before overwrite.
    const backupFile = join(backups, v4File.replace(/^[a-zA-Z]:/, '').replace(/^[\\/]+/, '').replace(/[:]/g, '_'))
    assert.equal(existsSync(backupFile), true)
    assert.deepEqual(readFileSync(backupFile), original4)

    // Idempotent: a second pass sees no legacy id and does not rewrite bytes.
    const beforeV4 = readFileSync(v4File)
    const beforeV3 = readFileSync(v3File)
    const second = run(sessions, backups, root)
    assert.match(second, /migrated files=0 unchanged=2 headers=0 selected-events=0/)
    assert.deepEqual(readFileSync(v4File), beforeV4)
    assert.deepEqual(readFileSync(v3File), beforeV3)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-session-preset: canonical qwen38 sessions stay byte-identical', () => {
  const root = mkdtempSync(join(tmpdir(), 'qol-preset-noop-'))
  try {
    const sessions = join(root, 'sessions')
    const backups = join(root, 'backups')
    const file = join(sessions, 'ws', 'sess-2', 'session.v4.jsonl.zstd')
    mkdirSync(join(sessions, 'ws', 'sess-2'), { recursive: true })
    const original = packFrames([
      JSON.stringify({ type: 'session', id: 'sess-2', agentPreset: 'qwen38' }),
      JSON.stringify({ type: 'agent-preset/selected', data: { agentPreset: 'qwen38' } }),
    ])
    writeFileSync(file, original)

    const output = run(sessions, backups, root)
    assert.match(output, /migrated files=0 unchanged=1 headers=0 selected-events=0/)
    assert.deepEqual(readFileSync(file), original)
    assert.equal(existsSync(backups), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
