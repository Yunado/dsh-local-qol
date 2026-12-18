#!/usr/bin/env node
/**
 * One-shot migration for qol v0.4.x: normalize legacy session preset ids to
 * the canonical `qwen38` id (the old user preset id was `qwen38-qol`, and the
 * interim v0.4.0 build briefly used `local`). Sessions already recording
 * `qwen38` are left byte-for-byte untouched.
 *
 * Why: DSH resolves a resumed session's preset from its durable log (header
 * `agentPreset` plus `agent-preset/selected` events). Sessions recorded with
 * an id no longer published fail as agent-preset/not-found. qol v0.4.1+ keeps
 * the stable `qwen38` preset id (only its display name is `Local mode`), so
 * ordinary v0.3.x sessions need no rewrite; only legacy ids are normalized.
 *
 * Reads concatenated-frame Zstandard v3/v4 session logs and touches ONLY the
 * preset fields (never provider ids or recorded request bodies), backs up the
 * originals outside the sessions tree, and rewrites each changed file while
 * preserving the DSH JSONL physical invariant: the first independently
 * decodable Zstandard frame contains exactly the header line, and all event
 * rows follow in later checksummed frame(s). A torn frame refuses the whole run
 * before any file is changed. Idempotent.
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
const CANONICAL_PRESET = 'qwen38'
const LEGACY_PRESETS = new Set(['qwen38-qol', 'local'])
const SUPPORTED_NAMES = new Set(['session.v4.jsonl.zstd', 'session.v3.jsonl.zstd'])
const CHECKSUM_OPTIONS = { params: { [constants.ZSTD_c_checksumFlag]: 1 } }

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
    else if (SUPPORTED_NAMES.has(name)) out.push(path)
  }
}

/** Rewrite only the preset-id fields; keep every other byte of the JSON rows. */
function rewritePlaintext(text) {
  const lines = text.split('\n')
  let changed = false
  let headerHits = 0
  let selectedHits = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '' || (![...LEGACY_PRESETS].some(id => line.includes(`"${id}"`)) && !line.includes(`${CANONICAL_PRESET}"`))) continue
    let obj
    try { obj = JSON.parse(line) } catch { continue }
    let lineChanged = false
    if ((obj.type === 'session' || i === 0) && LEGACY_PRESETS.has(obj.agentPreset)) {
      obj.agentPreset = CANONICAL_PRESET
      changed = true
      lineChanged = true
      headerHits += 1
    }
    if (obj.type === 'agent-preset/selected' && LEGACY_PRESETS.has(obj.data?.agentPreset)) {
      obj.data.agentPreset = CANONICAL_PRESET
      changed = true
      lineChanged = true
      selectedHits += 1
    }
    if (obj.event?.type === 'agent-preset/selected' && LEGACY_PRESETS.has(obj.event.data?.agentPreset)) {
      obj.event.data.agentPreset = CANONICAL_PRESET
      changed = true
      lineChanged = true
      selectedHits += 1
    }
    if (lineChanged) lines[i] = JSON.stringify(obj)
  }
  // `split` retains the trailing empty element for an original final newline,
  // so joining preserves the exact ending without adding a blank line.
  return { changed, text: lines.join('\n'), headerHits, selectedHits }
}

/** Recompress with the first frame containing only the header line. */
function packPreservingHeaderFrame(text) {
  const newline = text.indexOf('\n')
  if (newline <= 0) throw new Error('session log has no header newline')
  const header = text.slice(0, newline + 1)
  const rest = text.slice(newline + 1)
  const headerFrame = zstdCompressSync(Buffer.from(header, 'utf8'), CHECKSUM_OPTIONS)
  if (rest.length === 0) return headerFrame
  return Buffer.concat([headerFrame, zstdCompressSync(Buffer.from(rest, 'utf8'), CHECKSUM_OPTIONS)])
}

function unpackFrames(buffer) {
  const scan = scanFrames(buffer)
  if (scan.tornStart !== undefined) throw new Error(`packed log torn at ${scan.tornStart}`)
  return {
    frames: scan.frames,
    decoded: scan.frames.map(frame => zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')),
  }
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

// Refuse any torn structural frame before touching any file.
for (const file of files) {
  const scan = scanFrames(readFileSync(file))
  if (scan.tornStart !== undefined) {
    throw new Error(`torn final zstd frame in ${file} at ${scan.tornStart}; refusing to rewrite`)
  }
}

let migrated = 0
let unchanged = 0
let headers = 0
let selecteds = 0
const byName = new Map()
for (const file of files) {
  const bytes = readFileSync(file)
  const scan = scanFrames(bytes)
  const plain = scan.frames.map(frame => zstdDecompressSync(bytes.subarray(frame.start, frame.end)).toString('utf8')).join('')
  const firstNewline = plain.indexOf('\n')
  if (firstNewline <= 0) throw new Error(`missing header newline in ${file}`)
  const headerOnly = plain.slice(0, firstNewline + 1)
  if (scan.frames.length === 0 || zstdDecompressSync(bytes.subarray(scan.frames[0].start, scan.frames[0].end)).toString('utf8') !== headerOnly) {
    throw new Error(`first frame is not the exact header line in ${file}`)
  }
  const result = rewritePlaintext(plain)
  if (!result.changed) { unchanged += 1; continue }
  const backupPath = join(backupDir, file.replace(/^[a-zA-Z]:/, '').replace(/^[\\/]+/, '').replace(/[:]/g, '_'))
  mkdirSync(dirname(backupPath), { recursive: true })
  copyFileSync(file, backupPath)
  const packed = packPreservingHeaderFrame(result.text)
  const verify = unpackFrames(packed)
  if (verify.decoded.join('') !== result.text) throw new Error(`round-trip mismatch for ${file}`)
  const rewrittenHeader = result.text.slice(0, result.text.indexOf('\n') + 1)
  if (verify.decoded[0] !== rewrittenHeader || verify.decoded.length > 2) {
    throw new Error(`header-frame verification failed for ${file}`)
  }
  writeFileSync(file, packed)
  migrated += 1
  headers += result.headerHits
  selecteds += result.selectedHits
  const name = file.replace(/\\/g, '/').split('/').slice(-1)[0]
  byName.set(name, (byName.get(name) ?? 0) + 1)
}
console.log(`migrated files=${migrated} unchanged=${unchanged} headers=${headers} selected-events=${selecteds}`)
console.log('by format:', Object.fromEntries(byName))
if (migrated > 0) console.log(`backup: ${backupDir}`)
