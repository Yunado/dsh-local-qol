#!/usr/bin/env node
/**
 * One-shot migration for qol v0.4.0: rewrite sessions' recorded preset id
 * from the legacy `qwen38` to the new `local` id.
 *
 * Why: DSH resolves a resumed session's preset from its durable log (header
 * `agentPreset` plus `agent-preset/selected` events). A session that records
 * `qwen38` fails as agent-preset/not-found once the declaration no longer
 * publishes that id, so every existing session must be rewritten before the
 * new plugin is loaded.
 *
 * Reads concatenated-frame Zstandard v4 session logs, touches ONLY the
 * preset fields (never provider ids or recorded request bodies), backs up the
 * original files outside the sessions tree, and recompresses the rewritten
 * plaintext as one checksummed frame. Idempotent: already-migrated sessions
 * are left byte-for-byte untouched.
 *
 * Usage (Node >= 24.22.3):
 *   node scripts/migrate-session-preset.mjs [sessionsDir] [backupDir]
 * Defaults: $DSH_HOME/sessions and $DSH_HOME/session-preset-migration-backup/<timestamp>.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { constants, zstdCompressSync, zstdDecompressSync } from 'node:zlib'

const ZSTD_MAGIC = 0xFD2FB528

/** Locate structurally complete Zstandard frames without decompressing. */
function scanFrames(buffer) {
  const frames = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    if (buffer.length - offset < 4) return { frames, tornStart: start }
    if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) {
      throw new Error(`invalid zstd frame magic at byte ${offset}`)
    }
    offset += 4
    if (offset === buffer.length) return { frames, tornStart: start }
    const descriptor = buffer.readUInt8(offset)
    offset += 1
    if ((descriptor & 0x18) !== 0) throw new Error(`reserved frame-header bits at byte ${offset - 1}`)
    const contentSizeFlag = descriptor >>> 6
    const singleSegment = (descriptor & 0x20) !== 0
    const checksum = (descriptor & 0x04) !== 0
    const dictionaryFlag = descriptor & 0x03
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes
    if (buffer.length - offset < remainingHeaderBytes) return { frames, tornStart: start }
    offset += remainingHeaderBytes
    for (;;) {
      if (buffer.length - offset < 3) return { frames, tornStart: start }
      const blockHeader = buffer.readUIntLE(offset, 3)
      offset += 3
      const lastBlock = (blockHeader & 1) !== 0
      const blockType = (blockHeader >>> 1) & 0x03
      const blockSize = blockHeader >>> 3
      if (blockType === 0x03) throw new Error(`reserved zstd block type at byte ${offset - 3}`)
      const payloadBytes = blockType === 0x01 ? 1 : blockSize
      if (buffer.length - offset < payloadBytes) return { frames, tornStart: start }
      offset += payloadBytes
      if (lastBlock) break
    }
    if (checksum) {
      if (buffer.length - offset < 4) return { frames, tornStart: start }
      offset += 4
    }
    frames.push({ start, end: offset })
  }
  return { frames }
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const st = statSync(path)
    if (st.isDirectory()) walk(path, out)
    else if (name === 'session.v4.jsonl.zstd') out.push(path)
  }
}

function rewritePlaintext(text) {
  const hadTrailing = text.endsWith('\n')
  const lines = text.split('\n')
  let changed = false
  let headerHits = 0
  let selectedHits = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '' || (!line.includes('"qwen38"') && !line.includes('"agentPreset"'))) continue
    let obj
    try { obj = JSON.parse(line) } catch { continue }
    let lineChanged = false
    if (obj.agentPreset === 'qwen38' && (obj.type === 'session' || i === 0)) {
      obj.agentPreset = 'local'
      changed = true
      lineChanged = true
      headerHits += 1
    }
    if (obj.type === 'agent-preset/selected' && obj.data?.agentPreset === 'qwen38') {
      obj.data.agentPreset = 'local'
      changed = true
      lineChanged = true
      selectedHits += 1
    }
    if (obj.event?.type === 'agent-preset/selected' && obj.event.data?.agentPreset === 'qwen38') {
      obj.event.data.agentPreset = 'local'
      changed = true
      lineChanged = true
      selectedHits += 1
    }
    if (lineChanged) lines[i] = JSON.stringify(obj)
  }
  return { changed, text: lines.join('\n') + (hadTrailing ? '\n' : ''), headerHits, selectedHits }
}

const home = process.env.DSH_HOME ?? join(homedir(), '.dsh')
const sessionsDir = process.argv[2] ?? join(home, 'sessions')
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupDir = process.argv[3] ?? join(home, 'session-preset-migration-backup', stamp)
if (!existsSync(sessionsDir)) {
  console.error(`sessions dir not found: ${sessionsDir}`)
  process.exit(1)
}
const files = []
walk(sessionsDir, files)
let migrated = 0
let unchanged = 0
let headers = 0
let selecteds = 0
for (const file of files) {
  const bytes = readFileSync(file)
  const scan = scanFrames(bytes)
  if (scan.tornStart !== undefined) throw new Error(`torn final zstd frame in ${file} at ${scan.tornStart}; refusing to rewrite`)
  const plain = scan.frames.map((frame) => zstdDecompressSync(bytes.subarray(frame.start, frame.end)).toString('utf8')).join('')
  const result = rewritePlaintext(plain)
  if (!result.changed) { unchanged += 1; continue }
  const backupPath = join(backupDir, file.replace(/^[a-zA-Z]:/, '').replace(/^[\\/]+/, '').replace(/[:]/g, '_'))
  mkdirSync(dirname(backupPath), { recursive: true })
  copyFileSync(file, backupPath)
  const packed = zstdCompressSync(Buffer.from(result.text, 'utf8'), { params: { [constants.ZSTD_c_checksumFlag]: 1 } })
  // Verify the artifact round-trips to the exact rewritten plaintext before overwrite.
  const verify = zstdDecompressSync(packed).toString('utf8')
  if (verify !== result.text) throw new Error(`round-trip mismatch for ${file}`)
  writeFileSync(file, packed)
  migrated += 1
  headers += result.headerHits
  selecteds += result.selectedHits
}
console.log(`migrated files=${migrated} unchanged=${unchanged} headers=${headers} selected-events=${selecteds}`)
if (migrated > 0) console.log(`backup: ${backupDir}`)
