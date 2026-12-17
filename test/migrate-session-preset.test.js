/**
 * The v0.4 preset-id migration script: packed session logs move from the
 * legacy `qwen38` preset id to `local`, back up first, preserve everything
 * else, and leave already-migrated files untouched.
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

test('migrate-session-preset: rewrites the header and selected events, backs up, keeps unrelated fields', () => {
  const root = mkdtempSync(join(tmpdir(), 'qol-preset-migrate-'))
  try {
    const sessions = join(root, 'sessions')
    const backups = join(root, 'backups')
    const file = join(sessions, 'ws', 'sess-1', 'session.v4.jsonl.zstd')
    mkdirSync(join(sessions, 'ws', 'sess-1'), { recursive: true })
    const original = [
      JSON.stringify({ type: 'session', id: 'sess-1', agentPreset: 'qwen38', provider: 'qwen38', createdAt: 1 }),
      JSON.stringify({ type: 'turn/start', data: { model: 'local-model' } }),
      JSON.stringify({ type: 'agent-preset/selected', data: { agentPreset: 'qwen38' } }),
      JSON.stringify({ type: 'event', event: { type: 'agent-preset/selected', data: { agentPreset: 'qwen38' } } }),
    ].join('\n') + '\n'
    writeFileSync(file, pack(original))

    const first = run(sessions, backups, root)
    assert.match(first, /migrated files=1 unchanged=0 headers=1 selected-events=2/)
    assert.match(first, /backup: /)

    const rewritten = zstdDecompressSync(readFileSync(file)).toString('utf8')
    const lines = rewritten.trim().split('\n').map((line) => JSON.parse(line))
    assert.equal(lines[0].agentPreset, 'local')
    // Only preset ids move; provider ids and recorded payloads stay untouched.
    assert.equal(lines[0].provider, 'qwen38')
    assert.equal(lines[0].id, 'sess-1')
    assert.deepEqual(lines[1], { type: 'turn/start', data: { model: 'local-model' } })
    assert.equal(lines[2].data.agentPreset, 'local')
    assert.equal(lines[3].event.data.agentPreset, 'local')
    assert.ok(!rewritten.includes('"agentPreset":"qwen38"'))

    // The original bytes were copied outside the sessions tree before overwrite.
    const backupFile = join(backups, file.replace(/^[a-zA-Z]:/, '').replace(/^[\\/]+/, '').replace(/[:]/g, '_'))
    assert.equal(existsSync(backupFile), true)
    assert.equal(zstdDecompressSync(readFileSync(backupFile)).toString('utf8'), original)

    // Idempotent: a second pass sees no legacy id and does not re-pocket bytes.
    const before = readFileSync(file)
    const second = run(sessions, backups, root)
    assert.match(second, /migrated files=0 unchanged=1 headers=0 selected-events=0/)
    assert.deepEqual(readFileSync(file), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-session-preset: a session without legacy preset ids stays byte-identical', () => {
  const root = mkdtempSync(join(tmpdir(), 'qol-preset-noop-'))
  try {
    const sessions = join(root, 'sessions')
    const backups = join(root, 'backups')
    const file = join(sessions, 'ws', 'sess-2', 'session.v4.jsonl.zstd')
    mkdirSync(join(sessions, 'ws', 'sess-2'), { recursive: true })
    const original = pack(`${JSON.stringify({ type: 'session', id: 'sess-2', agentPreset: 'local' })}\n`)
    writeFileSync(file, original)

    const output = run(sessions, backups, root)
    assert.match(output, /migrated files=0 unchanged=1 headers=0 selected-events=0/)
    assert.deepEqual(readFileSync(file), original)
    assert.equal(existsSync(backups), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
