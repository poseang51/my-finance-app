import Dexie, { type Transaction as DexieTransaction } from 'dexie'
import { db } from '../../database/db'
import type { SyncTombstone } from '../../types/database'
import { isSafeIterations } from '../backupService'
import { createSyncGist, findSyncGist, GistError, readSyncFile, writeSyncFile } from './gistClient'
import {
  createDeviceKey,
  deriveSyncKey,
  fromBase64,
  lockText,
  randomBytes,
  SYNC_PBKDF2_ITERATIONS,
  toBase64,
  unlockText,
  type LockedBox,
} from './syncCrypto'

// ============================================================
// Sync between your devices (laptop, iPhone, iPad).
//
// - Every device keeps ALL data in its own IndexedDB and works offline.
// - When online, the device downloads the encrypted file from your private
//   GitHub gist, merges it with its own data, and uploads the result.
// - Merge rule: for each record, the newest change wins (_mod = time of the
//   last change). Deleted records are remembered in sync_deleted.
// ============================================================

// Tables that are synced. app_metadata, sync_* and most settings stay on each device.
const RECORD_TABLES = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'savings_goals',
  'savings_contributions',
  'recurring',
  'customers',
  'invoices',
  'catalog_items',
  'quotations',
] as const
// Only these settings are shared. PIN lock, auto lock and backup reminder stay per device.
const SYNCED_SETTINGS = ['defaultCurrency', 'exchangeRateKhrPerUsd', 'businessProfile']
const ALL_SYNCED_TABLES = [...RECORD_TABLES, 'settings'] as const
type SyncedTable = (typeof ALL_SYNCED_TABLES)[number]

const SYNC_FORMAT = 1

type SyncRecord = Record<string, unknown> & { _mod?: number }
type Snapshot = {
  format: number
  savedAt: string
  tables: Record<SyncedTable, SyncRecord[]>
  deleted: SyncTombstone[]
}
// What is stored in the gist: only the salt (not secret) and the locked data.
type SyncFile = {
  app: 'my-finance-app'
  format: number
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  box: LockedBox
}

export type SyncErrorCode =
  | 'NOT_CONNECTED'
  | 'WRONG_PASSWORD'
  | 'BAD_FILE'
  | 'TOO_NEW'
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_MISMATCH'
  | 'NO_TOKEN'
  | GistError['code']

export class SyncError extends Error {
  readonly code: SyncErrorCode
  constructor(code: SyncErrorCode) {
    super(code)
    this.name = 'SyncError'
    this.code = code
  }
}

function toSyncError(caught: unknown): SyncError {
  if (caught instanceof SyncError) return caught
  if (caught instanceof GistError) return new SyncError(caught.code)
  console.error('Sync failed:', caught)
  return new SyncError('GITHUB_ERROR')
}

// ---------- status (for the Settings page and the header icon) ----------

export type SyncStatus = {
  connected: boolean
  syncing: boolean
  lastSyncAt: string | null
  error: SyncErrorCode | null
}

let status: SyncStatus = { connected: false, syncing: false, lastSyncAt: null, error: null }
const listeners = new Set<() => void>()

function setStatus(change: Partial<SyncStatus>) {
  status = { ...status, ...change }
  for (const listener of listeners) listener()
}
export function getSyncStatus(): SyncStatus {
  return status
}
export function subscribeSyncStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ---------- this device's connection (in sync_state) ----------

type Connection = {
  gistId: string
  salt: string
  iterations: number
  key: CryptoKey // from the sync password (non-extractable)
  deviceKey: CryptoKey // locks the GitHub token (non-extractable)
  token: LockedBox // the GitHub token, locked with deviceKey (never plain text)
}

async function loadConnection(): Promise<Connection | null> {
  const record = await db.sync_state.get('connection')
  return (record?.value as Connection | undefined) ?? null
}

async function readToken(connection: Connection): Promise<string> {
  return unlockText(connection.deviceKey, connection.token)
}

// ---------- change tracking (Dexie hooks) ----------

// Writes made BY the sync itself must not be stamped as new local changes.
const FROM_SYNC = Symbol('fromSync')
function isFromSync(transaction: DexieTransaction | undefined): boolean {
  for (let tx = transaction as (DexieTransaction & { parent?: DexieTransaction }) | undefined; tx; tx = tx.parent) {
    if ((tx as unknown as Record<symbol, boolean>)[FROM_SYNC]) return true
  }
  return false
}

let hooksInstalled = false

// Called once when the app starts.
export function installSyncHooks(): void {
  if (hooksInstalled) return
  hooksInstalled = true
  for (const name of ALL_SYNCED_TABLES) {
    const table = db.table(name)
    table.hook('creating', function (_key, record, transaction) {
      if (isFromSync(transaction)) return
      ;(record as SyncRecord)._mod = Date.now()
      transaction.on('complete', scheduleSync)
    })
    table.hook('updating', function (_changes, _key, _record, transaction) {
      if (isFromSync(transaction)) return undefined
      transaction.on('complete', scheduleSync)
      return { _mod: Date.now() }
    })
    table.hook('deleting', function (key, _record, transaction) {
      if (isFromSync(transaction) || !status.connected) return
      const id = String(key)
      transaction.on('complete', () => {
        void db.sync_deleted
          .put({ key: `${name}:${id}`, table: name, id, deletedAt: Date.now() })
          .then(scheduleSync)
      })
    })
  }
}

// ---------- snapshot and merge ----------

function keyField(table: SyncedTable): 'id' | 'key' {
  return table === 'settings' ? 'key' : 'id'
}

// When was this record last changed? Old records (before sync) use updatedAt / createdAt.
function modOf(record: SyncRecord): number {
  if (typeof record._mod === 'number') return record._mod
  const time = Date.parse(String(record.updatedAt ?? record.createdAt ?? ''))
  return Number.isNaN(time) ? 0 : time
}

async function readLocalSnapshot(): Promise<Snapshot> {
  const tables = {} as Snapshot['tables']
  await db.transaction('r', [...ALL_SYNCED_TABLES.map((name) => db.table(name)), db.sync_deleted], async () => {
    for (const name of ALL_SYNCED_TABLES) {
      const rows = (await db.table(name).toArray()) as SyncRecord[]
      tables[name] = name === 'settings' ? rows.filter((row) => SYNCED_SETTINGS.includes(String(row.key))) : rows
    }
  })
  return { format: SYNC_FORMAT, savedAt: new Date().toISOString(), tables, deleted: await db.sync_deleted.toArray() }
}

type MergeResult = { merged: Snapshot; changedForRemote: boolean }

function mergeSnapshots(local: Snapshot, remote: Snapshot): MergeResult {
  let changedForRemote = false

  // Deleted records: keep the latest delete time of each.
  const deleted = new Map<string, SyncTombstone>()
  for (const tomb of remote.deleted) deleted.set(tomb.key, tomb)
  for (const tomb of local.deleted) {
    const known = deleted.get(tomb.key)
    if (!known || tomb.deletedAt > known.deletedAt) {
      deleted.set(tomb.key, tomb)
      changedForRemote = true
    }
  }

  const tables = {} as Snapshot['tables']
  for (const name of ALL_SYNCED_TABLES) {
    const field = keyField(name)
    const byId = new Map<string, SyncRecord>()
    for (const row of remote.tables[name] ?? []) byId.set(String(row[field]), row)
    const remoteIds = new Set(byId.keys())
    for (const row of local.tables[name] ?? []) {
      const id = String(row[field])
      const other = byId.get(id)
      if (!other || modOf(row) > modOf(other)) {
        byId.set(id, row)
        changedForRemote = true
      }
    }
    // A record deleted after its last change stays deleted.
    tables[name] = [...byId.entries()]
      .filter(([id, row]) => {
        const tomb = deleted.get(`${name}:${id}`)
        const keep = !tomb || tomb.deletedAt < modOf(row)
        if (!keep && remoteIds.has(id)) changedForRemote = true
        return keep
      })
      .map(([, row]) => row)
  }

  return {
    merged: { format: SYNC_FORMAT, savedAt: new Date().toISOString(), tables, deleted: [...deleted.values()] },
    changedForRemote,
  }
}

// Make this device's tables equal to the merged snapshot (only what changed).
async function applyToLocal(merged: Snapshot): Promise<void> {
  await db.transaction('rw', [...ALL_SYNCED_TABLES.map((name) => db.table(name)), db.sync_deleted], async () => {
    ;(Dexie.currentTransaction as unknown as Record<symbol, boolean>)[FROM_SYNC] = true
    for (const name of ALL_SYNCED_TABLES) {
      const field = keyField(name)
      const table = db.table(name)
      const localRows = (await table.toArray()) as SyncRecord[]
      const localById = new Map(localRows.map((row) => [String(row[field]), row]))
      const wanted = merged.tables[name]
      const wantedIds = new Set(wanted.map((row) => String(row[field])))

      const toPut = wanted.filter((row) => {
        const mine = localById.get(String(row[field]))
        return !mine || modOf(mine) !== modOf(row)
      })
      // Settings that are not synced (PIN …) are never removed.
      const toDelete = localRows
        .filter((row) => !wantedIds.has(String(row[field])))
        .filter((row) => name !== 'settings' || SYNCED_SETTINGS.includes(String(row.key)))
        .map((row) => row[field] as string)

      if (toPut.length) await table.bulkPut(toPut)
      if (toDelete.length) await table.bulkDelete(toDelete)
    }
    await db.sync_deleted.clear()
    await db.sync_deleted.bulkPut(merged.deleted)
  })
}

// ---------- the sync file ----------

async function lockSnapshot(connection: Pick<Connection, 'key' | 'salt' | 'iterations'>, snapshot: Snapshot) {
  const file: SyncFile = {
    app: 'my-finance-app',
    format: SYNC_FORMAT,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: connection.iterations, salt: connection.salt },
    box: await lockText(connection.key, JSON.stringify(snapshot)),
  }
  return JSON.stringify(file)
}

function parseSyncFile(text: string): SyncFile {
  let file: SyncFile
  try {
    file = JSON.parse(text) as SyncFile
  } catch {
    throw new SyncError('BAD_FILE')
  }
  if (file?.app !== 'my-finance-app' || !file.kdf?.salt || !file.box?.data) throw new SyncError('BAD_FILE')
  if (!isSafeIterations(file.kdf.iterations)) throw new SyncError('BAD_FILE')
  if (file.format > SYNC_FORMAT) throw new SyncError('TOO_NEW')
  return file
}

async function unlockSnapshot(key: CryptoKey, file: SyncFile): Promise<Snapshot> {
  let text: string
  try {
    text = await unlockText(key, file.box)
  } catch {
    throw new SyncError('WRONG_PASSWORD')
  }
  const snapshot = JSON.parse(text) as Snapshot
  if (snapshot.format > SYNC_FORMAT) throw new SyncError('TOO_NEW')
  return snapshot
}

// ---------- connect / disconnect ----------

export type ConnectResult = 'created' | 'joined'

// What happens on this device when it joins an existing sync.
export async function countLocalTransactions(): Promise<number> {
  return db.transactions.count()
}

// Connect this device.
// - No sync file yet: this device's data becomes the first sync file ('created').
// - Sync file exists: this device's data is REPLACED by the synced data ('joined').
//   (Each new device has its own default accounts and categories; merging them
//   would create duplicates.)
export async function connectSync(tokenInput: string, password: string, passwordAgain: string | null): Promise<ConnectResult> {
  const token = tokenInput.trim()
  if (!token) throw new SyncError('NO_TOKEN')
  if (password.length < 8) throw new SyncError('PASSWORD_TOO_SHORT')
  try {
    const existingId = await findSyncGist(token)
    const deviceKey = await createDeviceKey()
    const lockedToken = await lockText(deviceKey, token)

    if (existingId) {
      const text = await readSyncFile(token, existingId)
      if (text) {
        const file = parseSyncFile(text)
        const key = await deriveSyncKey(password, fromBase64(file.kdf.salt), file.kdf.iterations)
        const remote = await unlockSnapshot(key, file)
        const connection: Connection = {
          gistId: existingId,
          salt: file.kdf.salt,
          iterations: file.kdf.iterations,
          key,
          deviceKey,
          token: lockedToken,
        }
        await db.sync_deleted.clear()
        await applyToLocal({ ...remote, deleted: remote.deleted ?? [] })
        await db.sync_state.put({ key: 'connection', value: connection })
        await finishSync(new Date().toISOString())
        return 'joined'
      }
    }

    // First device: create the sync file from this device's data.
    if (passwordAgain !== null && password !== passwordAgain) throw new SyncError('PASSWORD_MISMATCH')
    const salt = toBase64(randomBytes(16))
    const key = await deriveSyncKey(password, fromBase64(salt), SYNC_PBKDF2_ITERATIONS)
    const content = await lockSnapshot({ key, salt, iterations: SYNC_PBKDF2_ITERATIONS }, await readLocalSnapshot())
    const gistId = existingId ?? (await createSyncGist(token, content))
    if (existingId) await writeSyncFile(token, existingId, content)
    await db.sync_state.put({
      key: 'connection',
      value: { gistId, salt, iterations: SYNC_PBKDF2_ITERATIONS, key, deviceKey, token: lockedToken } satisfies Connection,
    })
    await finishSync(new Date().toISOString())
    return 'created'
  } catch (caught) {
    throw toSyncError(caught)
  }
}

// Is there already a sync file on GitHub? (decides "first device" or "join")
export async function hasSyncFile(tokenInput: string): Promise<boolean> {
  try {
    const token = tokenInput.trim()
    if (!token) throw new SyncError('NO_TOKEN')
    const id = await findSyncGist(token)
    return id !== null && (await readSyncFile(token, id)) !== null
  } catch (caught) {
    throw toSyncError(caught)
  }
}

// Stop syncing on this device. Your data on this device and on GitHub is kept.
export async function disconnectSync(): Promise<void> {
  await db.sync_state.clear()
  await db.sync_deleted.clear()
  setStatus({ connected: false, syncing: false, lastSyncAt: null, error: null })
}

// Set after signing out; the welcome screen is shown until you choose again.
export const SIGNED_OUT_KEY = 'myfinance.signedOut'

// Sign out: send the last changes to GitHub first, then remove ALL data from this
// device. Your data stays in your encrypted gist; sign in again to get it back.
// If the last sync fails (e.g. no internet), nothing is removed.
export async function signOutThisDevice(): Promise<void> {
  await syncNow()
  const after = getSyncStatus()
  if (!after.connected) throw new SyncError('NOT_CONNECTED')
  if (after.error) throw new SyncError(after.error)
  await db.delete()
  // Show the welcome (sign in) screen next, whatever the address was.
  localStorage.setItem(SIGNED_OUT_KEY, '1')
  window.location.hash = '#/'
  window.location.reload()
}

async function finishSync(when: string) {
  await db.sync_state.put({ key: 'lastSyncAt', value: when })
  setStatus({ connected: true, syncing: false, lastSyncAt: when, error: null })
}

// ---------- sync now ----------

let running: Promise<void> | null = null
let again = false

export function syncNow(): Promise<void> {
  if (running) {
    again = true // something changed while syncing: run once more afterwards
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function syncOnce(): Promise<void> {
  const connection = await loadConnection()
  if (!connection) {
    setStatus({ connected: false })
    return
  }
  if (!navigator.onLine) {
    setStatus({ connected: true, error: 'OFFLINE' })
    return
  }
  setStatus({ connected: true, syncing: true })
  try {
    const token = await readToken(connection)
    const text = await readSyncFile(token, connection.gistId)
    const remote = text
      ? await unlockSnapshot(connection.key, parseSyncFile(text))
      : ({ format: SYNC_FORMAT, savedAt: '', tables: {}, deleted: [] } as unknown as Snapshot)
    const local = await readLocalSnapshot()
    const { merged, changedForRemote } = mergeSnapshots(local, { ...remote, deleted: remote.deleted ?? [] })
    await applyToLocal(merged)
    if (changedForRemote || !text) await writeSyncFile(token, connection.gistId, await lockSnapshot(connection, merged))
    await finishSync(new Date().toISOString())
  } catch (caught) {
    setStatus({ syncing: false, error: toSyncError(caught).code })
  }
}

// ---------- automatic sync ----------

let timer: ReturnType<typeof setTimeout> | undefined

// A few seconds after the last change, so several quick changes are sent together.
export function scheduleSync(): void {
  if (!status.connected) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), 3000)
}

let listening = false

// Called when the app starts, and again right after connecting.
export async function startAutoSync(): Promise<void> {
  const connection = await loadConnection()
  const last = (await db.sync_state.get('lastSyncAt'))?.value
  setStatus({ connected: connection !== null, lastSyncAt: typeof last === 'string' ? last : null })
  if (!connection) return
  void syncNow()
  if (listening) return
  listening = true
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  // Also every 5 minutes while the app is open (changes from your other devices).
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow()
  }, 5 * 60 * 1000)
}
