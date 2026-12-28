import { db } from '../database/db'
import { CURRENT_SCHEMA_VERSION } from '../database/schema'
import { FinanceError } from './errors'

// ============================================================
// Encrypted backups.
//
// How it works (all inside your browser, using the built-in Web Crypto API):
// 1. Read every table into one JSON object.
// 2. Turn your password into a 256-bit key with PBKDF2-SHA-256
//    (600,000 rounds + a random "salt", so guessing passwords is slow).
// 3. Lock the JSON with AES-GCM using that key and a random "IV".
//    AES-GCM also detects a wrong password or a changed file.
// 4. Save salt + IV + locked data in a .json file.
//
// The password is never saved anywhere: not in the file, not in the database.
// If you forget it, the backup cannot be opened. Nobody can recover it.
// ============================================================

export const BACKUP_FORMAT = 'my-finance-app-backup'
export const BACKUP_FORMAT_VERSION = 1
export const MIN_PASSWORD_LENGTH = 8
export const PBKDF2_ITERATIONS = 600_000

// Files made by this app use 600,000 rounds. A file asking for far fewer would be weak,
// and one asking for billions would freeze the app, so both are refused.
export function isSafeIterations(value: number): boolean {
  return Number.isInteger(value) && value >= 100_000 && value <= 10_000_000
}

export const BACKUP_TABLES = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'savings_goals',
  'savings_contributions',
  'settings',
  'app_metadata',
  'recurring',
  'customers',
  'invoices',
  'catalog_items',
  'quotations',
] as const
export type BackupTable = (typeof BACKUP_TABLES)[number]

// What is inside the locked part.
export type BackupPayload = {
  schemaVersion: number
  exportedAt: string
  tables: Record<BackupTable, unknown[]>
}

// The file saved to disk. Everything here is public except "data", which is encrypted.
export type BackupFile = {
  format: typeof BACKUP_FORMAT
  formatVersion: number
  createdAt: string
  appSchemaVersion: number
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  data: string // base64 of the encrypted JSON
}

// ---------- small helpers ----------

export function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

export async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

// ---------- export ----------

export async function readAllData(): Promise<BackupPayload> {
  const tables = {} as Record<BackupTable, unknown[]>
  await db.transaction('r', BACKUP_TABLES.map((name) => db.table(name)), async () => {
    for (const name of BACKUP_TABLES) tables[name] = await db.table(name).toArray()
  })
  return { schemaVersion: CURRENT_SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables }
}

export async function createEncryptedBackup(password: string): Promise<BackupFile> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new FinanceError('PASSWORD_TOO_SHORT')

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS)
  return createBackupWithKey(key, toBase64(salt), PBKDF2_ITERATIONS)
}

// Same as above, with a key that was already made from the password
// (used by the automatic Google Drive backup, which keeps only the key, never the password).
export async function createBackupWithKey(key: CryptoKey, salt: string, iterations: number): Promise<BackupFile> {
  const payload = await readAllData()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(payload))
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: payload.exportedAt,
    appSchemaVersion: payload.schemaVersion,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    data: toBase64(locked),
  }
}

// Remember when the last backup was made (shown on the Backup page).
export async function markBackupDone(when: string): Promise<void> {
  await db.app_metadata.put({ key: 'lastBackupAt', value: when })
}

export function backupFileName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`
  return `my-finance-backup-${stamp}.json`
}

// ---------- open (used by restore in Step 8.2) ----------

// Check the outside of the file before trying the password.
export function parseBackupFile(text: string): BackupFile {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new FinanceError('BACKUP_INVALID')
  }
  const f = file as Partial<BackupFile>
  if (
    !f ||
    f.format !== BACKUP_FORMAT ||
    typeof f.data !== 'string' ||
    f.kdf?.name !== 'PBKDF2' ||
    typeof f.kdf.salt !== 'string' ||
    typeof f.kdf.iterations !== 'number' ||
    !isSafeIterations(f.kdf.iterations) ||
    f.cipher?.name !== 'AES-GCM' ||
    typeof f.cipher.iv !== 'string'
  ) {
    throw new FinanceError('BACKUP_INVALID')
  }
  if ((f.formatVersion ?? 0) > BACKUP_FORMAT_VERSION || (f.appSchemaVersion ?? 0) > CURRENT_SCHEMA_VERSION) {
    throw new FinanceError('BACKUP_TOO_NEW')
  }
  return f as BackupFile
}

export async function decryptBackup(file: BackupFile, password: string): Promise<BackupPayload> {
  let plain: ArrayBuffer
  try {
    const key = await deriveKey(password, fromBase64(file.kdf.salt), file.kdf.iterations)
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(file.cipher.iv) }, key, fromBase64(file.data))
  } catch {
    // AES-GCM fails both for a wrong password and for a damaged file.
    throw new FinanceError('BACKUP_WRONG_PASSWORD')
  }
  let payload: BackupPayload
  try {
    payload = JSON.parse(new TextDecoder().decode(plain)) as BackupPayload
  } catch {
    throw new FinanceError('BACKUP_INVALID')
  }
  // Backups made before version 2 have no 'recurring' table: treat it as empty.
  if (payload?.tables && payload.tables.recurring === undefined) payload.tables.recurring = []
  // Backups made before version 4 have no invoices.
  if (payload?.tables && payload.tables.customers === undefined) payload.tables.customers = []
  if (payload?.tables && payload.tables.invoices === undefined) payload.tables.invoices = []
  // Backups made before version 5 have no items library.
  if (payload?.tables && payload.tables.catalog_items === undefined) payload.tables.catalog_items = []
  // Backups made before version 6 have no quotations.
  if (payload?.tables && payload.tables.quotations === undefined) payload.tables.quotations = []
  if (!payload?.tables || BACKUP_TABLES.some((name) => !Array.isArray(payload.tables[name]))) {
    throw new FinanceError('BACKUP_INVALID')
  }
  // Every record must have its primary key ("id", or "key" for settings and app_metadata).
  for (const name of BACKUP_TABLES) {
    const keyField = name === 'settings' || name === 'app_metadata' ? 'key' : 'id'
    const ok = payload.tables[name].every(
      (row) => typeof row === 'object' && row !== null && typeof (row as Record<string, unknown>)[keyField] === 'string',
    )
    if (!ok) throw new FinanceError('BACKUP_INVALID')
  }
  return payload
}

// ---------- reminder ----------

// Should we remind you to make a backup?
// Only when there is something worth saving (at least one transaction).
export async function backupReminderStatus(now: number): Promise<{ show: boolean; days: number | null }> {
  const reminderDays = (await db.settings.get('backupReminderDays'))?.value
  const limit = typeof reminderDays === 'number' ? reminderDays : 7
  if (limit <= 0 || (await db.transactions.count()) === 0) return { show: false, days: null }
  const last = (await db.app_metadata.get('lastBackupAt'))?.value
  if (!last) return { show: true, days: null }
  const days = Math.floor((now - Date.parse(last)) / 86_400_000)
  return { show: days >= limit, days }
}

// ---------- delete everything ----------

// Delete the whole database on this device. When the app starts again it creates
// a new empty database with the default accounts and categories.
export async function wipeAllData(): Promise<void> {
  await db.delete()
}

// ---------- restore ----------

export function countRecords(payload: BackupPayload): Record<BackupTable, number> {
  return Object.fromEntries(BACKUP_TABLES.map((name) => [name, payload.tables[name].length])) as Record<
    BackupTable,
    number
  >
}

// Replace ALL data on this device with the data from the backup.
// It runs in one database transaction: if anything fails, nothing is changed.
// ---------- add back only what is missing ----------
// For something deleted by mistake: take from the backup only the records that are no
// longer on this device. Nothing on this device is changed or removed.
export const MERGE_TABLES = BACKUP_TABLES.filter((name) => name !== 'settings' && name !== 'app_metadata')
export type MergeTable = (typeof MERGE_TABLES)[number]
type Row = { id: string; number?: string; name?: string; description?: string; note?: string }

export async function findMissing(payload: BackupPayload): Promise<Record<MergeTable, Row[]>> {
  const missing = {} as Record<MergeTable, Row[]>
  for (const name of MERGE_TABLES) {
    const rows = payload.tables[name] as unknown as Row[]
    const here = new Set((await db.table(name).toCollection().primaryKeys()).map(String))
    missing[name] = rows.filter((row) => !here.has(String(row.id)))
  }
  return missing
}

export async function addMissing(payload: BackupPayload, tables: MergeTable[]): Promise<number> {
  const missing = await findMissing(payload)
  let added = 0
  await db.transaction('rw', [...tables.map((name) => db.table(name)), db.sync_deleted], async () => {
    for (const name of tables) {
      const rows = missing[name]
      if (rows.length === 0) continue
      await db.table(name).bulkAdd(rows)
      // Forget that they were deleted, so sync does not delete them again.
      await db.sync_deleted.bulkDelete(rows.map((row) => `${name}:${row.id}`))
      added += rows.length
    }
  })
  return added
}

export async function restoreFromPayload(payload: BackupPayload): Promise<void> {
  await db.transaction('rw', BACKUP_TABLES.map((name) => db.table(name)), async () => {
    for (const name of BACKUP_TABLES) {
      const table = db.table(name)
      await table.clear()
      await table.bulkAdd(payload.tables[name])
    }
    // Record the restore, and keep the restored "last backup" time.
    await db.app_metadata.put({ key: 'lastRestoreAt', value: new Date().toISOString() })
  })
}
